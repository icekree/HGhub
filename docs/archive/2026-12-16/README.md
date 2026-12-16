# HGhub 1.2.1 会话归档（2026-12-16）

本目录归档 HGhub 1.2.1 修复过程中两段会话（及安装/保全会话）的有效信息，
便于后续接手、复现修复或继续维护。

> 已做脱敏处理：不包含 Apple ID、设备 UDID、签名证书、密码、验证码及本机绝对路径等敏感内容。

## 文件说明

- [handoff.md](./handoff.md)：主开发会话（Trae「帮我运行项目」）交接文档——需求、提交、技术方案、构建/安装手册、产物校验值、遗留事项。
- [review-session.md](./review-session.md)：Codex 审查/验证会话（「审查并验证 iOS 连播与收藏分页修复」）要点——审查发现、修复、验证结果、分类页 410 问题与动态发现方案。
- [install-session.md](./install-session.md)：Codex 安装/保全会话（「通过 USB 安装 HGhub IPA」）要点——设备连接、Sideloadly 流程、信任与开发者模式、网络排查经验。

## 基本信息

- 上游仓库：https://github.com/Minireel/HGhub
- Fork 仓库：https://github.com/icekree/HGhub
- 基线版本：`v1.2.1` / `v1.2.1-source`（`5f88442`）
- 修复分支：`fix/direct-api`（最新 `6ec4343`）
- 归档分支：`archive/ios-builds-20261216`（8 个 iOS IPA + 本目录文档）
- 对比链接：https://github.com/icekree/HGhub/compare/v1.2.1...fix/direct-api

## 重要约束

1. 上游 `main` 已重置为 0.0.x 新架构（空壳播放器、需要自行添加片源），**不要从上游 `main` 拉代码**，也不要用 0.0.4 覆盖 1.2.1。
2. 不要把 `fix/direct-api` 合并到 `main`，不要删除 `v1.2.1` 标签。
3. 上游会随时变更接口或下线内容频道；若播放/列表接口再次变化，需重新适配。
