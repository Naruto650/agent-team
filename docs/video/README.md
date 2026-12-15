# AgentArts Demo 实拍素材

录制时间：2026-12-13  
规格：1920×1080、30fps、H.264、无音轨。  
已处理：裁掉浏览器地址栏与书签栏，遮挡账号 ID 和资产卡所有者 ID，去除加载空白段。

## 文件

| 文件 | 时长 | 内容 |
|---|---:|---|
| `01-AgentArts资产总览.mp4` | 17.0s | 6 个原生多智能体、12 个单智能体、32 个工作流及目标任务卡片 |
| `02-十节点项目装配工作流.mp4` | 19.5s | 十节点画布、Code 门禁、三段 LLM、最终确定性门禁与结束节点 |
| `03-生产Trace与PASS证据.mp4` | 18.7s | AgentOps 调用链列表、目标任务 trace、调用树与 `__GATE_PASS__` 输出 |
| `04-MissionControl同Trace复核.mp4` | 20.5s | Mission Control 生产 Trace 面板、`__GATE_PASS__`、60.5s、10 spans、9/10 节点及调用链 |

## 旁白口径

- 资产页展示的是 **12 个单智能体** 和 **6 个原生多智能体**。当前“我的资产 → Skill”页无数据，因此本批素材没有展示 Skill，也不要再念“7 个 Skill”。
- 第 3、4 段展示的是 **2026-12-02 的真实生产 trace**，trace ID 为 `be16c486622053c271a656b41c1fde56`，不是 2026-12-13 新跑出的 PASS。
- AgentOps 的该条 trace 页面显示：`60.5 s`、`Total Token 2.3 万`、`Input Token 1.65 万`、`Output Token 6,461`。讲稿中“生产 trace token 未披露”应改为“AgentOps trace 显示 2.3 万 total tokens”。
- 2026-12-13 控制台试运行共尝试两次，均返回 `__GATE_BLOCKED__`，原因是 Commander/项目审查的 LLM 印章输出漂移，例如 `PIS-FOUR-DEMO-1` 与 `PIS-FOUR-DEPT-DEMO-1` 不一致。这属于 fail-closed 生效，不能剪成 PASS，也不能说成“刚刚跑出的生产 PASS”。
- 第 3 段没有展示 `/validate`。如果最终视频需要该镜头，应另行补录；不要把点击“试运行”说成平台 validate。

## 辅助文件

原始录屏、试采画面和检查帧保存在 `_work/`，不随最终交付件提交。
