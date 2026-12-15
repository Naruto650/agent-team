# P0-8 非开发成员复现操作单

> 给复现人的说明：你不需要懂代码，只需要按步骤执行并记录结果。
> 不要向开发要“额外命令”，不要修改代码；遇到错误先记录，再交给团队处理。

## 0. 你需要准备

- Windows 10/11
- PowerShell（开始菜单搜索“PowerShell”）
- 团队提供的项目目录，或仓库地址
- 可联网环境（`pnpm install` 需要下载依赖）
- 截图工具

本次本机验证环境：

- Node.js `v24.20.0`
- pnpm `11.25.0`
- 代码提交 `4ce880a`

复现时优先使用与团队相同的 Node/pnpm 版本。

## 1. 打开项目目录

打开 PowerShell，执行（路径按实际项目位置替换）：

```powershell
cd "F:\codex project\team"
```

如果你在另一台机器上复现，先拿到团队给的项目副本，或执行：

```powershell
git clone <团队提供的仓库地址>
cd agent-team
```

## 2. 检查环境

逐条执行，并把输出记下来：

```powershell
node --version
pnpm --version
git rev-parse --short HEAD
```

如果 `node` 提示“不是内部或外部命令”：

- 安装 Node.js LTS（建议 20 以上），安装后重新打开 PowerShell。

如果 `pnpm` 提示“不是内部或外部命令”：

```powershell
corepack enable
corepack prepare pnpm@11.25.0 --activate
```

或：

```powershell
npm install -g pnpm@11.25.0
```

## 3. 安装依赖

```powershell
pnpm install
```

预期：命令正常结束，不出现红色报错。

## 4. 运行确定性 Demo

```powershell
pnpm demo:competition
echo "EXIT=$LASTEXITCODE"
```

预期结果：

- `EXIT=0`
- 最后一行包含 `done`
- 输出中包含 `deterministic regression evidence only; not real AgentArts execution evidence`
- 输出会生成一个临时目录，这是本地回归 Demo，不是 AgentArts 生产运行

请截取完整终端窗口，至少包含：

- 你执行的命令
- 最后 5 行输出
- `EXIT=0`

## 5. 填写复现记录

| 项目 | 填写内容 |
|---|---|
| 复现人姓名 |  |
| 是否参与本项目开发 | 是 / 否 |
| 日期和时间 |  |
| 机器 / Windows 版本 |  |
| Node 版本 |  |
| pnpm 版本 |  |
| 代码提交 |  |
| `pnpm install` 是否成功 | 是 / 否 |
| `pnpm demo:competition` 退出码 |  |
| 最后一行是否为 `done` | 是 / 否 |
| 是否出现报错 | 是 / 否 |
| 报错原文（如有） |  |
| 终端截图路径 |  |
| 复现人签字 |  |

## 6. 遇到错误时

不要修改代码，不要跳过错误，按下面做：

1. 复制完整报错文本；
2. 截图终端；
3. 记录你执行到第几步；
4. 把记录发给团队；
5. 团队修复文档或环境后，你从第 2 步重新开始。

## 7. 独立性要求

- 开发人员不能坐在旁边指导、代敲命令或替你判断；
- 你只能阅读 README 和这份操作单；
- 如果你需要开发口头解释才能继续，说明复现文档还不够清楚，应记录为问题；
- 复现成功后，由你签字，开发人员只做见证。

## 8. 重要边界

- `pnpm demo:competition` 是确定性本地回归 Demo，不是 AgentArts 生产 trace；
- 不要把它说成“已在 AgentArts 生产运行”；
- 不要使用或记录任何 API Key、账号 ID、手机号等敏感信息。
