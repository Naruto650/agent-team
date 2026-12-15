# 第三方依赖与许可证说明

> 用途：P0-8 提交自检中的第三方依赖与原创性说明。
> 更新日期：2026-12-09

## 运行时依赖

- 项目运行时代码使用 Node.js 内置模块，不依赖第三方 npm 运行时包。
- `examples/campus-book-market` 同样只使用 Node.js 内置模块。
- 华为云 AgentArts、模型服务、Skill 和运行时属于华为云平台服务，不随仓库再分发。

## 开发与测试依赖

| 依赖 | 用途 | 许可证 |
|---|---|---|
| TypeScript | 类型检查与构建 | Apache-2.0 |
| Vitest | 单元/集成测试 | MIT |
| tsx | TypeScript 脚本执行 | MIT |
| esbuild | 构建与打包 | MIT |
| @types/node | Node.js 类型声明 | MIT |
| pnpm | 包管理器 | MIT |

## 数据与素材

- 未使用第三方论文数据集、行业数据库或外部语料库。
- `examples/campus-book-market` 的演示数据为团队自行构造的合成数据。
- PPT 中的 AgentArts 截图由团队从自己的控制台截取；ER 图、流程图和对比图为团队自制。
- 未直接包装其他赛事作品；仓库历史、设计文档和运行证据可追溯。

## 边界

- 本文件不替代正式法律意见；如提交平台要求逐包许可证全文，可在提交前从 `pnpm-lock.yaml` 生成完整依赖清单。
