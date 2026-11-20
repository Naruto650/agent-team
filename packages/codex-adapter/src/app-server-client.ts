import { spawn, spawnSync, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { createInterface } from 'node:readline';

export interface AppServerTransport {
  write(line: string): void | Promise<void>;
  onLine(handler: (line: string) => void): void;
  close(): Promise<void>;
}

interface PendingRequest {
  resolve(value: unknown): void;
  reject(error: Error): void;
  timer: NodeJS.Timeout;
}

export interface AppServerClientOptions {
  command: string;
  args: string[];
  transport?: AppServerTransport;
  requestTimeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 30_000;

export class AppServerClient {
  private readonly transport: AppServerTransport;
  private readonly requestTimeoutMs: number;
  private readonly pending = new Map<number, PendingRequest>();
  private nextId = 1;

  constructor(options: AppServerClientOptions) {
    this.transport = options.transport ?? createStdioTransport(options.command, options.args);
    this.requestTimeoutMs = options.requestTimeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  async start(): Promise<void> {
    this.transport.onLine((line) => this.handleLine(line));
    await this.request('initialize', {
      clientInfo: {
        name: 'agent-team',
        title: 'Agent Team',
        version: '0.1.0',
      },
      capabilities: {
        experimentalApi: true,
        requestAttestation: false,
      },
    });
    await this.notify('initialized');
  }

  async request<T>(method: string, params: unknown): Promise<T> {
    const id = this.nextId++;
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params });
    const promise = new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`app-server request timed out: ${method}`));
      }, this.requestTimeoutMs);
      this.pending.set(id, { resolve: (value) => resolve(value as T), reject, timer });
    });

    await this.transport.write(`${payload}\n`);
    return promise;
  }

  async notify(method: string, params?: unknown): Promise<void> {
    const payload = params === undefined
      ? JSON.stringify({ jsonrpc: '2.0', method })
      : JSON.stringify({ jsonrpc: '2.0', method, params });
    await this.transport.write(`${payload}\n`);
  }

  handleLine(line: string): void {
    if (!line.trim()) {
      return;
    }

    const message = JSON.parse(line) as {
      id?: number;
      result?: unknown;
      error?: { message?: string };
    };

    if (typeof message.id !== 'number') {
      return;
    }

    const pending = this.pending.get(message.id);
    if (!pending) {
      return;
    }

    this.pending.delete(message.id);
    clearTimeout(pending.timer);

    if (message.error) {
      pending.reject(new Error(message.error.message ?? 'app-server request failed'));
      return;
    }

    pending.resolve(message.result);
  }

  async close(): Promise<void> {
    for (const [id, pending] of this.pending) {
      clearTimeout(pending.timer);
      pending.reject(new Error(`app-server closed before response ${id}`));
    }
    this.pending.clear();
    await this.transport.close();
  }
}

function createStdioTransport(command: string, args: string[]): AppServerTransport {
  const child: ChildProcessWithoutNullStreams = spawn(command, args, {
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const lineReader = createInterface({ input: child.stdout });
  let lineHandler: (line: string) => void = () => undefined;

  lineReader.on('line', (line) => lineHandler(line));

  child.stderr.on('data', (chunk) => {
    const message = String(chunk).trim();
    if (message) {
      process.stderr.write(`[codex-app-server] ${message}\n`);
    }
  });

  child.on('exit', (code, signal) => {
    if (code !== 0 && code !== null) {
      process.stderr.write(`[codex-app-server] exited code=${code} signal=${signal ?? 'none'}\n`);
    }
  });

  return {
    write: (line) => {
      if (child.stdin.destroyed) {
        throw new Error('app-server stdin is closed');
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
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (child.exitCode === null) {
            child.kill("SIGKILL");
          }
          resolve();
        }, 1_500);
        child.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      });
    },
  };
}


