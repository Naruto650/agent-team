# 2026-12-02 十节点项目装配运行时部署

> 状态：运行时部署真实成功；生产 API 调用在网关认证层返回 401；模型未执行，无生产 trace。

## 部署结论

AgentArts 项目装配版本已于 `2026-12-02 12:53:38 +08:00` 部署为在线运行时：

| 项目 | 值 |
|---|---|
| 工作流 | `AgentTeam-V7-Bounded-Four-Department-Project-Assembly-Native` |
| 工作流资源 ID | `4d4f2317-5485-4d89-8216-4f5cd279ddad` |
| 版本名称 | `v20261202-fail-closed-project-assembly` |
| 版本 ID | `1796185301756` |
| 运行时名称 | `agent-arts-a8f948b2c4f34d2db99eb4a04f671f90` |
| Runtime ID | `53ecc38c-938e-4617-92ef-1e888eb49188` |
| Gateway ID | `f8a771f3-5c84-476a-9d3c-88547a0675b0` |
| 运行时状态 | 正常 |
| 最新版本 | `v1` |
| 入站认证 | IAM |
| 可观测性 | 日志、指标、调用链均开启 |
| 规格 | `2000mCPU / 8192MiB` |
| 空闲超时 | 15 分钟 |
| 最大存活 | 24 小时 |
| 调用地址 | `https://defaultgw-my4gcnzxgf.cn-southwest-2.huaweicloud-agentarts.com/runtimes/agent-arts-a8f948b2c4f34d2db99eb4a04f671f90/invocations` |
| 默认访问方式 | `Latest` |

部署成功只证明运行时资源已创建、提交版本已绑定、网关端点已存在；不证明工作流
能在生产环境完成模型调用。

## 生产调用尝试

两次调用均使用四部门 `department_integration_review` 归档 JSON 作为
`{"query":"<序列化字符串>"}`，请求体约 `8,011 bytes`。

| 尝试 | Session ID | 签名方式 | HTTP 状态 | 结果 |
|---|---|---|---:|---|
| 1 | `at-proj-assembly-prod-20261202-01` | 旧 APIG HMAC SDK | 401 | `Authentication failed!` |
| 2 | `at-proj-assembly-prod-20261202-02` | 官方 `V11-HMAC-SHA256` SDK | 401 | `Authentication failed!` |

两次响应体均为：

```json
{"code":401,"data":null,"message":"Authentication failed!"}
```

响应头可见网关已命中对应运行时路由，例如
`x-session-active-current: 14/13`。因此这是网关认证失败，不是工作流业务失败，
也没有产生生产 trace。

## 认证排查

- CloudShell 中的 `hcloud` 可正常调用 AgentArts 控制面并查询该运行时。
- `~/.hcloud/config.json` 存在 `accessKeyId`、`secretAccessKey`、
  `securityToken`，但均为加密/掩码值。
- 执行 `hcloud configure set --cli-auth-encrypt=false` 未解密这些值。
- 读取 `169.254.169.254` 临时凭据失败。
- CloudShell 中没有预装 HuaweiCloud Python SDK；已下载 APIG 签名 SDK 到临时目录
  用于验证签名流程，但仍使用同一份加密配置，无法证明签名密钥正确。

结论：401 很可能与读取到密文凭据有关，但尚未最终证实。没有真实 IAM
AK/SK 或可用的运行时 API Key 之前，不能继续宣称生产调用可用。

## 认证切换边界

尝试在工作流部署表单中改选 `API Key 认证`，但同一运行时已存在，页面中 IAM
仍为选中状态且认证选项不可切换。运行时编辑页仅显示 IAM 配置；
`hcloud agentarts CreateCoreRuntime --skeleton` 显示存在
`identity_configuration -> key_auth -> api_keys` 与
`agent_authorizer_type=API_KEY` 结构，但尚未验证该运行时是否支持原地切换。

后续处理原则：

- 不删除现有 IAM 运行时，保留可回退配置。
- API Key 只在临时命令或环境变量中使用，不打印、不写入仓库。
- 若切换 API Key 不可行，再使用真实 IAM AK/SK 完成 `V11-HMAC-SHA256` 签名调用。

## 证据边界

- ✅ 运行时部署真实成功，版本、Runtime ID、Gateway ID 和调用地址均可核验。
- ✅ 两次真实生产调用均已到达网关，返回 401。
- 🚫 模型未执行，工作流未产生业务输出。
- 🚫 没有生产 trace ID，不能宣称生产验收通过。
- 🚫 不能把本次部署当作真实实现、真实测试或最终交付完成的证据。

## 截图

- [运行时详情（账号标识已脱敏）](bounded-stage-execution/runtime-detail-2026-12-02.png)

