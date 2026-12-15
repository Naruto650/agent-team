# 2026-12-02 真实产物验收：校园二手书交易平台

> 这是 P0-1 的本地真实产物验收记录。产物可以构建、测试和运行，并生成了真实 artifact hash；
> 更新后的十节点门禁已部署到 AgentArts，并用这组真实值完成生产重跑。见
> [生产 PASS 记录](2026-12-02-artifact-acceptance-production-pass.md)。

## 产物

| 项目 | 值 |
|---|---|
| 名称 | `campus-book-market` |
| 版本 | `0.1.0` |
| 路径 | `examples/campus-book-market` |
| 构建 | ✅ 通过（86ms） |
| 测试 | ✅ 2 个测试文件、7 项测试通过（1546ms） |
| 运行时 | ✅ 通过（6 项 HTTP 检查） |

## Artifact hash

```text
algorithm = sha256
rootHash  = 9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b
digest    = sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b
files     = 5
bytes     = 25563
```

## 最终门禁回填值

```json
{
  "runtime_validation": "passed",
  "artifact_validation": "passed",
  "final_artifact_hash": "sha256:9191f88bc38d2c49b71533ecb13cc80ab59220cc290d88ce05205e1a501ff89b",
  "execution_status": "executed"
}
```

## 最终门禁回放

更新后的十节点最终门禁已经用上面这组真实值完成本地确定性回放：

- 门禁决策：`__GATE_PASS__`
- 门禁定义：`docs/competition/evidence/bounded-stage-execution/four-department-stages/project-assembly.json`
- 门禁定义 SHA-256：`121b2d052984d9607e6623bb4d740959290b8f33fb39b010d7a34bc0e2c6e56b`
- 回放结果：`runtime_validation=passed`、`artifact_validation=passed`、`final_artifact_hash=sha256:9191f88b...`、`execution_status=executed`
- 机器记录：[final-gate-replay-2026-12-02.json](artifact-acceptance/final-gate-replay-2026-12-02.json)

这次回放证明新门禁能接受并保留真实验收值。

## 生产侧重跑

更新后的门禁已发布为 `v20261202-acceptance-gate-v2` 并部署到现有 IAM 运行时：

- Session：`atprodaccept--519c26fsid4ksw3`
- Execution：`aeca7c20-0760-4c3b-acc2-c339223c9674`
- Trace：`be16c486622053c271a656b41c1fde56`
- 生产决策：`__GATE_PASS__`
- 生产输出：`runtime_validation=passed`、`artifact_validation=passed`、`final_artifact_hash=sha256:9191f88b...`、`execution_status=executed`
- 证据：[生产 PASS 记录](2026-12-02-artifact-acceptance-production-pass.md)

## 运行时检查

- ✅ `GET /health`：HTTP 200，37ms
- ✅ `GET / static storefront`：HTTP 200，5ms
- ✅ `POST /api/books`：HTTP 201，6ms
- ✅ `GET /api/books?q=计算机`：HTTP 200，3ms
- ✅ `POST /api/orders`：HTTP 201，4ms
- ✅ `POST /api/orders duplicate returns 409`：HTTP 409，3ms

## 真值边界

- ✅ 产物在本地真实执行了 build、7 项 vitest 测试和 6 项 HTTP 运行时检查。
- ✅ 生成了覆盖 `dist/` 全部文件的确定性 SHA-256 artifact hash。
- ✅ 更新后的最终门禁已在本地用真实值回放通过，并保持 fail-closed 一致性校验。
- ✅ 更新后的门禁已部署到 AgentArts，并用这组真实值完成生产重跑，生成真实 execution 和 trace。
- 🚫 产物不是 AgentArts 工作流自动生成的；它是 P0-1 的本地真实产物。
- 🚫 这不代表四部门设计级 backlog 已全部关闭；它只关闭 P0-1 的“真实产物 + build/test/hash”闭环。

## 机器记录

- [campus-book-market-2026-12-02.json](artifact-acceptance/campus-book-market-2026-12-02.json)
