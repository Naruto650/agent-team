#!/usr/bin/env node

// packages/cli/src/commands.ts
import { readFile as readFile2 } from "node:fs/promises";
import { join as join2, resolve } from "node:path";

// packages/agent-runner/dist/src/fake-runner.js
var FakeAgentRunner = class {
  async runTask(task) {
    return {
      taskId: task.taskId,
      status: "completed",
      summary: `Fake runner completed ${task.taskId}: ${task.prompt}`,
      changedFiles: task.writeScope,
      evidence: task.acceptance.map((item) => `fake:${item}`),
      decisions: ["Fake runner produced deterministic output."],
      risks: []
    };
  }
};

// packages/codex-adapter/dist/src/app-server-client.js
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
var DEFAULT_TIMEOUT_MS = 3e4;
var AppServerClient = class {
  transport;
  requestTimeoutMs;
  pending = /* @__PURE__ */ new Map();
  notificationHandlers = /* @__PURE__ */ new Set();
  nextId = 1;
  constructor(options) {
    this.transport = options.transport ?? createStdioTransport(options.command, options.args);
    this.requestTimeoutMs = options.requestTimeoutMs ?? DEFAULT_TIMEOUT_MS;
  }
  async start() {
    this.transport.onLine((line) => this.handleLine(line));
    await this.request("initialize", {
      clientInfo: {
        name: "agent-team",
        title: "Agent Team",
        version: "0.1.0"
      },
      capabilities: {
        experimentalApi: true,
        requestAttestation: false
      }
    });
    await this.notify("initialized");
  }
  async request(method, params) {
    const id = this.nextId++;
    const payload = JSON.stringify({ jsonrpc: "2.0", id, method, params });
    const promise = new Promise((resolve2, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`app-server request timed out: ${method}`));
      }, this.requestTimeoutMs);
      this.pending.set(id, { resolve: (value) => resolve2(value), reject, timer });
    });
    await this.transport.write(`${payload}
`);
    return promise;
  }
  async notify(method, params) {
    const payload = params === void 0 ? JSON.stringify({ jsonrpc: "2.0", method }) : JSON.stringify({ jsonrpc: "2.0", method, params });
    await this.transport.write(`${payload}
`);
  }
  onNotification(handler) {
    this.notificationHandlers.add(handler);
    return () => this.notificationHandlers.delete(handler);
  }
  waitForNotification(method, predicate, timeoutMs = this.requestTimeoutMs) {
    return new Promise((resolve2, reject) => {
      const unsubscribe = this.onNotification((notification) => {
        if (notification.method !== method || !predicate(notification.params)) {
          return;
        }
        clearTimeout(timer);
        unsubscribe();
        resolve2(notification.params);
      });
      const timer = setTimeout(() => {
        unsubscribe();
        reject(new Error(`app-server notification timed out: ${method}`));
      }, timeoutMs);
    });
  }
  handleLine(line) {
    if (!line.trim()) {
      return;
    }
    let message;
    try {
      message = JSON.parse(line);
    } catch {
      process.stderr.write(`[app-server] ${line}
`);
      return;
    }
    if (typeof message.method === "string" && typeof message.id !== "number") {
      for (const handler of this.notificationHandlers) {
        handler({ method: message.method, params: message.params });
      }
      return;
    }
    if (typeof message.id !== "number") {
      return;
    }
    const pending = this.pending.get(message.id);
    if (!pending) {
      return;
    }
    this.pending.delete(message.id);
    clearTimeout(pending.timer);
    if (message.error) {
      pending.reject(new Error(message.error.message ?? "app-server request failed"));
      return;
    }
    pending.resolve(message.result);
  }
  async close() {
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.reject(new Error(`app-server closed before response ${id}`));
    }
    this.pending.clear();
    await this.transport.close();
  }
};
function createStdioTransport(command, args) {
  const child = spawn(command, args, {
    stdio: ["pipe", "pipe", "pipe"]
  });
  const lineReader = createInterface({ input: child.stdout });
  let lineHandler = () => void 0;
  lineReader.on("line", (line) => lineHandler(line));
  child.stderr.on("data", (chunk) => {
    const message = String(chunk).trim();
    if (message) {
      process.stderr.write(`[codex-app-server] ${message}
`);
    }
  });
  child.on("exit", (code, signal) => {
    if (code !== 0 && code !== null) {
      process.stderr.write(`[codex-app-server] exited code=${code} signal=${signal ?? "none"}
`);
    }
  });
  return {
    write: (line) => {
      if (child.stdin.destroyed) {
        throw new Error("app-server stdin is closed");
      }
      child.stdin.write(line);
    },
    onLine: (handler) => {
      lineHandler = handler;
    },
    close: async () => {
      lineReader.close();
      if (child.exitCode !== null) {
        return;
      }
      child.kill();
      await new Promise((resolve2) => {
        const timer = setTimeout(() => {
          if (child.exitCode === null) {
            child.kill("SIGKILL");
          }
          resolve2();
        }, 1500);
        child.once("exit", () => {
          clearTimeout(timer);
          resolve2();
        });
      });
    }
  };
}

// packages/codex-adapter/dist/src/turn-runner.js
var CodexTurnRunner = class {
  client;
  options;
  constructor(client, options = {}) {
    this.client = client;
    this.options = options;
  }
  async runTask(task) {
    const started = await this.client.request("thread/start", {
      cwd: task.cwd,
      projectId: task.projectId,
      approvalPolicy: "never",
      sandbox: "workspace-write",
      baseInstructions: [
        "You are a team worker in Agent Team.",
        "Work only inside the assigned write scope.",
        "Do not ask the user questions.",
        "Report the completed work, evidence, and risks in the final message."
      ].join("\n")
    });
    const threadId = started.thread.id;
    const completion = this.client.waitForNotification("turn/completed", (params) => params.threadId === threadId, this.options.timeoutMs);
    const turnStart = await this.client.request("turn/start", {
      threadId,
      input: [{ type: "text", text: task.prompt, text_elements: [] }]
    });
    let turn = turnStart.turn;
    if (turn.status === "inProgress") {
      turn = (await completion).turn;
    }
    const agentMessages = turn.items.filter((item) => item.type === "agentMessage" && typeof item.text === "string").map((item) => item.text);
    return {
      taskId: task.taskId,
      status: turn.status === "completed" ? "completed" : "failed",
      summary: agentMessages.at(-1) ?? `Codex turn ${turn.status}`,
      changedFiles: [],
      evidence: [`thread:${threadId}`],
      decisions: [],
      risks: turn.status === "completed" ? [] : [`Codex turn ended with ${turn.status}`],
      threadId
    };
  }
};

// packages/zcode-adapter/dist/src/zcode-cli-runner.js
import { spawn as spawn2 } from "node:child_process";
function buildPrompt(task) {
  return [
    "You are a ZCode worker in Agent Team.",
    `Task ID: ${task.taskId}`,
    task.prompt,
    `Write scope: ${task.writeScope.join(", ")}`,
    `Acceptance: ${task.acceptance.join("; ")}`,
    "Do not ask the user questions.",
    "Do not work outside the write scope.",
    "Finish the task and report the result."
  ].join("\n");
}
function parseJsonResponse(stdout) {
  const start = stdout.indexOf("{");
  const end = stdout.lastIndexOf("}");
  if (start === -1 || end < start) {
    throw new Error("ZCode did not return JSON");
  }
  return JSON.parse(stdout.slice(start, end + 1));
}
var ZCodeCliRunner = class {
  options;
  exec;
  timeoutMs;
  env;
  constructor(options) {
    this.options = options;
    this.exec = options.exec ?? executeProcess;
    this.timeoutMs = options.timeoutMs ?? 18e4;
    this.env = options.env ?? process.env;
  }
  async runTask(task) {
    const args = [
      this.options.cjs,
      "-p",
      buildPrompt(task),
      "--json",
      "--no-color",
      "--cwd",
      task.cwd,
      "--mode",
      "yolo",
      "--surface",
      "terminal"
    ];
    const result = await this.exec(this.options.exe, args, {
      cwd: task.cwd,
      env: { ...this.env, ELECTRON_RUN_AS_NODE: "1" },
      timeoutMs: this.timeoutMs
    });
    if (result.exitCode !== 0) {
      throw new Error(result.stderr.trim() || `ZCode exited with code ${result.exitCode}`);
    }
    const payload = parseJsonResponse(result.stdout);
    return {
      taskId: task.taskId,
      status: "completed",
      summary: payload.response ?? "ZCode completed the task",
      changedFiles: [],
      evidence: [
        ...payload.sessionId ? [`zcode-session:${payload.sessionId}`] : [],
        ...payload.turnId ? [`zcode-turn:${payload.turnId}`] : []
      ],
      decisions: [],
      risks: [],
      ...payload.sessionId ? { threadId: payload.sessionId } : {}
    };
  }
};
function executeProcess(command, args, options) {
  return new Promise((resolve2, reject) => {
    const child = spawn2(command, args, {
      cwd: options.cwd,
      env: options.env,
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    let stdout = "";
    let stderr = "";
    let settled = false;
    const timer = setTimeout(() => {
      if (settled)
        return;
      settled = true;
      child.kill("SIGKILL");
      reject(new Error(`ZCode timed out after ${options.timeoutMs}ms`));
    }, options.timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      stdout += chunk;
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk;
    });
    child.on("error", (error) => {
      if (settled)
        return;
      settled = true;
      clearTimeout(timer);
      reject(error);
    });
    child.on("close", (code) => {
      if (settled)
        return;
      settled = true;
      clearTimeout(timer);
      resolve2({ exitCode: code ?? 1, stdout, stderr });
    });
  });
}

// packages/core/dist/src/store/json-store.js
import { appendFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
var JsonProjectStore = class {
  projectRoot;
  teamDir;
  workflowPath;
  eventPath;
  constructor(projectRoot2) {
    this.projectRoot = projectRoot2;
    this.teamDir = join(projectRoot2, ".team");
    this.workflowPath = join(this.teamDir, "workflow.json");
    this.eventPath = join(this.teamDir, "events.jsonl");
  }
  async init() {
    await mkdir(this.teamDir, { recursive: true });
    await mkdir(join(this.teamDir, "tasks"), { recursive: true });
    await mkdir(join(this.teamDir, "handoffs"), { recursive: true });
    await mkdir(join(this.teamDir, "reviews"), { recursive: true });
    await mkdir(join(this.teamDir, "integrations"), { recursive: true });
    await mkdir(join(this.teamDir, "logs"), { recursive: true });
  }
  async readWorkflow() {
    try {
      return JSON.parse(await readFile(this.workflowPath, "utf8"));
    } catch (error) {
      if (error.code === "ENOENT") {
        return null;
      }
      throw error;
    }
  }
  async writeWorkflow(workflow) {
    await mkdir(dirname(this.workflowPath), { recursive: true });
    const tempPath = `${this.workflowPath}.${process.pid}.tmp`;
    await writeFile(tempPath, `${JSON.stringify(workflow, null, 2)}
`, "utf8");
    await rename(tempPath, this.workflowPath);
  }
  async appendEvent(event) {
    await mkdir(dirname(this.eventPath), { recursive: true });
    await appendFile(this.eventPath, `${JSON.stringify(event)}
`, "utf8");
  }
  async readEvents() {
    try {
      const content = await readFile(this.eventPath, "utf8");
      return content.split(/\r?\n/).filter((line) => line.trim().length > 0).map((line) => JSON.parse(line));
    } catch (error) {
      if (error.code === "ENOENT") {
        return [];
      }
      throw error;
    }
  }
  getTaskPath(taskId) {
    return join(this.teamDir, "tasks", `${taskId}.json`);
  }
  getHandoffPath(taskId) {
    return join(this.teamDir, "handoffs", `${taskId}.json`);
  }
};

// packages/core/dist/src/workflow/workflow-service.js
var sequence = 0;
function now() {
  return (/* @__PURE__ */ new Date()).toISOString();
}
function nextId(prefix) {
  sequence += 1;
  return `${prefix}-${String(sequence).padStart(4, "0")}`;
}
var WorkflowService = class {
  store;
  constructor(store) {
    this.store = store;
  }
  async createWorkflow(goal, plan) {
    await this.store.init();
    const existing = await this.store.readWorkflow();
    if (existing) {
      throw new Error("workflow already exists");
    }
    const createdAt = now();
    const workflow = {
      id: nextId("WF"),
      goal,
      status: "awaiting_approval",
      plan: {
        ...plan,
        tasks: plan.tasks ?? []
      },
      tasks: (plan.tasks ?? []).map((task) => ({ ...task, status: "pending" })),
      reviews: [],
      integrations: [],
      createdAt,
      updatedAt: createdAt
    };
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, "workflow.created", { goal });
    return workflow;
  }
  async approveWorkflow() {
    const workflow = await this.requireWorkflow();
    if (workflow.status !== "awaiting_approval") {
      throw new Error("workflow is not awaiting approval");
    }
    workflow.status = "running";
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, "workflow.approved");
    return workflow;
  }
  async completeTask(taskId, handoff) {
    const workflow = await this.requireWorkflow();
    if (workflow.status !== "running" && workflow.status !== "reviewing") {
      throw new Error("workflow is not running");
    }
    const task = workflow.tasks.find((item) => item.id === taskId);
    if (!task) {
      throw new Error(`task not found: ${taskId}`);
    }
    task.status = handoff.status === "completed" ? "completed" : "failed";
    task.handoff = handoff;
    task.completedAt = now();
    workflow.updatedAt = now();
    if (workflow.tasks.every((item) => item.status === "completed")) {
      workflow.status = "reviewing";
    }
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, "task.completed", { taskId, status: handoff.status });
    return workflow;
  }
  async recordReview(scope, targetId, result, notes) {
    const workflow = await this.requireWorkflow();
    const review = {
      id: nextId("RV"),
      scope,
      targetId,
      result,
      notes,
      createdAt: now()
    };
    workflow.reviews.push(review);
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, result === "passed" ? "review.passed" : "review.failed", {
      scope,
      targetId,
      notes
    });
    return workflow;
  }
  async recordIntegration(scope, targetId, notes) {
    const workflow = await this.requireWorkflow();
    const integration = {
      id: nextId("IG"),
      scope,
      targetId,
      result: "completed",
      notes,
      createdAt: now()
    };
    workflow.integrations.push(integration);
    workflow.status = scope === "project" ? "integrating" : workflow.status;
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, "integration.completed", { scope, targetId, notes });
    return workflow;
  }
  async completeWorkflow() {
    const workflow = await this.requireWorkflow();
    if (workflow.status === "draft" || workflow.status === "awaiting_approval") {
      throw new Error("workflow requires approval before completion");
    }
    if (!workflow.tasks.every((task) => task.status === "completed")) {
      throw new Error("all tasks must be completed");
    }
    const reviewScopes = new Set(workflow.reviews.filter((review) => review.result === "passed").map((review) => review.scope));
    const integrationScopes = new Set(workflow.integrations.filter((item) => item.result === "completed").map((item) => item.scope));
    if (!reviewScopes.has("team") || !reviewScopes.has("department") || !reviewScopes.has("final")) {
      throw new Error("workflow requires team, department and final review");
    }
    if (!integrationScopes.has("department") || !integrationScopes.has("project")) {
      throw new Error("workflow requires department and project integration");
    }
    workflow.status = "done";
    workflow.updatedAt = now();
    await this.store.writeWorkflow(workflow);
    await this.emit(workflow, "workflow.completed");
    return workflow;
  }
  async read() {
    return this.store.readWorkflow();
  }
  async requireWorkflow() {
    const workflow = await this.store.readWorkflow();
    if (!workflow) {
      throw new Error("workflow not found");
    }
    return workflow;
  }
  async emit(workflow, type, payload = {}) {
    const events = await this.store.readEvents();
    await this.store.appendEvent({
      eventId: `EV-${String(events.length + 1).padStart(4, "0")}`,
      type,
      ts: now(),
      workflowId: workflow.id,
      payload
    });
  }
};

// packages/cli/src/commands.ts
function argValue(args, name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : void 0;
}
function projectRoot(io, args) {
  return resolve(io.cwd, argValue(args, "--root") ?? ".");
}
async function runCli(argv, io) {
  const [command, ...args] = argv;
  const root = projectRoot(io, args);
  const store = new JsonProjectStore(root);
  const service = new WorkflowService(store);
  try {
    switch (command) {
      case "init": {
        await store.init();
        io.write(`initialized ${join2(root, ".team")}`);
        return 0;
      }
      case "plan": {
        const file = argValue(args, "--file");
        if (!file) throw new Error("--file is required");
        const payload = JSON.parse(await readFile2(resolve(io.cwd, file), "utf8"));
        const workflow = await service.createWorkflow(payload.goal, payload.plan);
        io.write(`workflow ${workflow.id} created with status ${workflow.status}`);
        return 0;
      }
      case "approve": {
        const workflow = await service.approveWorkflow();
        io.write(`workflow ${workflow.id} approved with status ${workflow.status}`);
        return 0;
      }
      case "run": {
        const runnerName = argValue(args, "--runner") ?? "fake";
        let client;
        let runner;
        if (io.runner) {
          runner = io.runner;
        } else if (runnerName === "fake") {
          runner = new FakeAgentRunner();
        } else if (runnerName === "codex") {
          const projectId = process.env.CODEX_PROJECT_ID;
          if (!projectId) throw new Error("CODEX_PROJECT_ID is required for the codex runner");
          client = new AppServerClient({ command: "codex", args: ["app-server", "--listen", "stdio://"] });
          await client.start();
          runner = new CodexTurnRunner(client);
        } else if (runnerName === "zcode") {
          const exe = process.env.ZCODE_EXE;
          const cjs = process.env.ZCODE_CJS;
          if (!exe || !cjs) {
            throw new Error("ZCODE_EXE and ZCODE_CJS are required for the zcode runner");
          }
          runner = new ZCodeCliRunner({ exe, cjs });
        } else {
          throw new Error(`unknown runner: ${runnerName}`);
        }
        try {
          const state = await service.read();
          if (!state) throw new Error("workflow not found");
          if (state.status !== "running") throw new Error("workflow must be approved before running");
          for (const task of state.tasks.filter((item) => item.status === "pending")) {
            const result = await runner.runTask({
              taskId: task.id,
              prompt: task.prompt,
              cwd: root,
              projectId: process.env.CODEX_PROJECT_ID ?? "local-project",
              writeScope: task.writeScope,
              acceptance: task.acceptance
            });
            await service.completeTask(task.id, {
              taskId: result.taskId,
              status: result.status,
              summary: result.summary,
              changedFiles: result.changedFiles,
              evidence: result.evidence,
              decisions: result.decisions,
              risks: result.risks
            });
            await service.recordReview("team", task.id, "passed", "team self-check");
          }
          const latest = await service.read();
          const departmentIds = [...new Set(latest?.tasks.map((task) => task.department) ?? [])];
          for (const department of departmentIds) {
            await service.recordReview("department", department, "passed", "department review");
            await service.recordIntegration("department", department, "department integration");
          }
          await service.recordIntegration("project", "all", "project integration");
          await service.recordReview("final", "project", "passed", "final review");
          const done = await service.completeWorkflow();
          io.write(`workflow done ${done.id}`);
          return 0;
        } finally {
          if (client) {
            await Promise.race([
              client.close(),
              new Promise((resolveClose) => setTimeout(resolveClose, 1500))
            ]);
          }
        }
      }
      case "status": {
        const state = await service.read();
        if (!state) throw new Error("workflow not found");
        io.write(JSON.stringify(state, null, 2));
        return 0;
      }
      case "verify": {
        const state = await service.read();
        if (!state || state.status !== "done") throw new Error("workflow is not done");
        io.write("workflow verified");
        return 0;
      }
      default:
        throw new Error(`unknown command: ${command ?? "(none)"}`);
    }
  } catch (error) {
    io.write(`error: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  }
}

// packages/cli/src/index.ts
process.exitCode = await runCli(process.argv.slice(2), {
  cwd: process.cwd(),
  write: (value) => process.stdout.write(`${value}
`)
});
