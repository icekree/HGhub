# HGhub 1.2.1 修复交接文档（主开发会话）

日期：2026-12-16  
来源：Trae 主开发会话「帮我运行项目」

## 1. 仓库与分支

| 项目 | 值 |
| --- | --- |
| 上游仓库 | https://github.com/Minireel/HGhub |
| Fork 仓库 | https://github.com/icekree/HGhub |
| 基线标签 | `v1.2.1`（对应提交 `5f88442`，1.2.1 源码另存为分支 `v1.2.1-source`） |
| 主修复分支 | `fix/direct-api`（最新 `6ec4343`） |
| 中间分支 | `fix/ios-autoplay`（`38c62d3`，仅历史参考） |
| 归档分支 | `archive/ios-builds-20261216`（`88f900b`，8 个 IPA；后续追加本归档文档） |

注意事项：

- 上游 `Minireel/HGhub` 的 `main` 已被重置为 0.0.x 新架构（空壳播放器，需要自行添加片源）。一切以 fork 的 `fix/direct-api` 为准，不要再从上游 `main` 拉取或合并。
- 不要删除 `v1.2.1` 标签，不要将 `fix/direct-api` 合并到 `main`。
- 对比：https://github.com/icekree/HGhub/compare/v1.2.1...fix/direct-api

## 2. 用户需求

1. macOS 版能运行、首页正常联网。
2. 「我的 → 我的收藏」能加载全部收藏，不再只显示前 12 条（滑动分批加载）。
3. iPhone 版：一集播完自动切下一集时不能一直转圈；手动选集正常。用户确认最终 `fixed5` 的自动连播已通过（见 `review-session.md`）。
4. 上游停用统一信封接口 `POST /api/edge/request`（503 `接口已停用`）后，客户端仍可正常使用。
5. 源码与产物保留到 fork（`v1.2.1-source`、tag `v1.2.1`、修复分支、IPA 产物）。
6. 之后清理本机痕迹，只在 GitHub 保留代码与归档产物。

## 3. 提交历史（`fix/direct-api`，按时间顺序）

| 提交 | 说明 |
| --- | --- |
| `11295e9` | fix(ios): 自动连播时静音起播，绕过 WKWebView 手势限制 |
| `d0d6098` | fix(player): iOS 切集时释放旧媒体，避免自动连播卡在缓冲 |
| `38c62d3` | feat(profile): 收藏/历史支持滑动分批加载，不再只显示前 12 条 |
| `7c2f144` | fix(net): 上游停用 `/api/edge/request`，改为直接请求业务接口 |
| `5754b9a` | ci(ios): 改用 `macos-15-intel` runner，避开 arm64 队列超时 |
| `b562919` | fix(player): iOS 自动连播先释放旧播放器，并补一次 `play` 兜底 |
| `d8e81bc` | fix(player): 换集复用同一个 video 元素，避免 iOS 自动连播重建播放器卡缓冲 |
| `7015701` | fix(player): 给 video 加上 autoplay 属性，换源后由 WebKit 自行起播 |
| `f248000` | fix(net): 线路测速改为检查业务 API |
| `14d26c8` | fix(player): 同一部剧复用 video 元素，换集尊重用户暂停（审查后修复） |
| `6ec4343` | fix(profile): 收藏分页收尾并保留 Feed 顺序（审查后修复） |

### 3.1 网络直连与线路测速（`7c2f144`、`f248000`）

- 上游停用 `POST /api/edge/request`（返回 503 `{"status":0,"msg":"接口已停用"}`），业务接口直连仍可用：
  - `GET /api/videos?page=1&size=2`
  - `POST /api/videos/{id}/episodes/{ep}/playback`
  - `POST /api/account/loginByPassword`
- `src-tauri/src/net.rs` 的 `edge()` 由「统一 POST + base64 信封」改为：
  - URL = `{origin}{path}`，按传入 method 发 GET/POST；
  - 有 body 时 `Content-Type: application/json` 直发 JSON；
  - 保留 `Accept: application/json`、`Referer`、`Authorization: Bearer`；
  - 保留重试、401 处理、逐跳重定向检查与 DNS/内网地址安全校验；删除 base64 信封逻辑。
- `f248000`：线路测速由只测首页改为测业务 API；仅 GET 和实际取流 POST 可重试；Bearer 凭据仍绑定线路；镜像仅供游客。
- 环境经验：
  - `huangguoai.com` 在部分网络环境存在 DNS 污染/TLS 握手失败；本机曾通过 Clash Verge 将兜底组 `Final` 从 DIRECT 切到 PROXY 才可访问（可能被重载重置，后来已恢复 DIRECT）。
  - `.ai` 线路首页返回 200，但对应业务接口可能返回 HTML 404，不能只看首页判断线路可用。
  - iOS 端 `reqwest` 不读取系统代理；首页失败时优先在 App 内切换线路/镜像，或让手机走 VPN/TUN。

### 3.2 收藏/历史分页（`38c62d3`、`6ec4343`）

- 原实现写死 `ids.slice(0, 12)`，只显示前 12 条收藏。
- 改为 `BATCH = 12` 分批加载：滚动接近底部（原 320px 触发）加载下一批；含 `genRef`/`moreLoadingRef` 防并发与切 tab 串数据，`idsKey` 变化重置首屏。
- Codex 审查后（`6ec4343`）：
  - 用列表末尾可见性触发分页，解决首批不足一屏时无法继续加载的问题；
  - 按 ID 去重并保留原顺序；失败条目可单独重试；
  - 详情失败不再让条目消失；Feed 收到完整 ID 列表。
- 回归测试验证了 24 条有序加载、取消收藏、失败重试及进入 Feed 后完整列表。

### 3.3 iOS 自动连播修复演进

**现象**：一集播完自动切下一集一直转圈；手动选任意集可播；失败后手动选第三集再回第二集又能播。说明接口与地址正常，问题在自动切集时播放器状态/元素重建。

**修复迭代**：

1. `11295e9`：WKWebView 手势策略下 `play()` 可能抛 `NotAllowedError`；被拒时静音重试，成功后恢复原 `muted`，记录 `play.muted_recovery`。
2. `d0d6098`：`ended` 状态下仅 `pause()` 不释放原生播放器；新增 `release()`：销毁 hls、`pause()`、`removeAttribute("src")`、`load()`，记录 `source.release`。
3. `b562919`：`onEnded` 先 `release()` 再切下一集，并加一次 `play()` 兜底。
4. `d8e81bc` / `7015701`：换集瞬间 `playUrl` 为空会卸载并重建 `<VideoSurface>`/`<video>`；改为保留上一集 URL（`lastPlayRef`/`surfaceSrc`），在同一个 `<video>` 上换 `src`；`<video>` 增加 `autoPlay={autoPlay && active}`。
5. 审查后（`14d26c8`）：
   - 同一部剧复用 `<video>`，由 `VideoSurface` 统一管理换源；
   - 移除会打断用户主动暂停的 3 秒定时补播；iOS 仅在仍有播放意图且尚未起播时补试一次，25 秒未起播显示可重试错误；
   - 防止等待新地址期间旧源事件写入新一集播放状态。

**验证结果**：

- Chromium：两次自动换集复用同一个播放器；主动暂停不被覆盖。
- macOS 隔离测试包：真实片源完成 `1 → 2 → 3`，日志确认共用同一播放器，第三集进度继续推进。
- iPhone 真机：`fixed5`（构建 `6ec4343`）安装后，用户反馈「自动播放我已经验证通过了」。
- 缓冲故障注入测试在原分支和修复分支均超时（已知问题，未解决）。

### 3.4 分类页 410 问题与动态发现方案（审查会话后续，尚未实现）

- 「AI换脸」「AI魔改」两个频道已被官方下线：官网与三个官方镜像的旧页面及 API 均返回 HTTP 410 `{"status":0,"msg":"内容已下线"}`；未找到替代入口。
- 客户端仍硬编码这两个频道并统一显示「重试或切换线路」，造成误导。
- 已给出「自动发现公开频道 + 游客可访问校验」方案（详见 `review-session.md`），**尚未写代码**，`fix/direct-api` 仍停在 `6ec4343`，未构建 `fixed6`。

## 4. 播放诊断

- `src/playbackDiagnostics.ts` 提供诊断日志，App 设置中可开启「播放诊断日志」，复现后「复制播放诊断日志」。
- 关键事件：`play.request`、`play.rejected`、`source.load`、`page.active`、`source.release`、`protocol.request`、`proxy.end`、`media.loadedmetadata`。
- 排查建议：`page.active`/`play.rejected` 区分页面挂起与起播策略拒绝；若走原生 HLS，关注 `protocol.request`、`proxy.end`、`media.loadedmetadata`；`hg://` 字节范围响应异常时，可用支持 Range/206 的本机 HTTP 媒体代理做对照。

## 5. 构建与安装手册

### 5.1 本地构建/检查

```bash
pnpm install
pnpm build          # tsc + vite
pnpm test:api-loading
cd src-tauri && cargo check && cargo test
```

- 本地设了 Rust 工具链时需保证 `cargo` 在 PATH（本次为编译安装过 Rust，清理阶段已卸载）。
- macOS 桌面版：`pnpm app:build` 可产出 `.app`；DMG 打包步骤在沙箱下可能失败，不影响 `.app` 运行。将 `.app` 复制到 `~/Applications` 使用。

### 5.2 iOS 云构建（GitHub Actions）

- 工作流：`.github/workflows/build-ios.yml`（`workflow_dispatch`，未签名 IPA）。
- runner 必须是 `macos-15-intel`（`5754b9a`）；arm64 runner 队列常超时被取消。
- 触发命令：

```bash
gh workflow run build-ios.yml --repo icekree/HGhub --ref fix/direct-api
```

- 成功后下载 artifact 重命名为 `artifacts/HGhub_1.2.1_ios_fixedN.ipa`（沿用版本 1.2.1 与原 bundle id `com.hghub.huangguo`，新文件名便于覆盖安装保留数据）。
- 已成功构建记录：
  - `48315364380`（`7015701` → `fixed4`）
  - `48318585670`（`6ec4343` → `fixed5`）

### 5.3 iOS 真机安装（Sideloadly）

1. Sideloadly 位于 `/Applications/Sideloadly.app`；免费 Apple ID 自签 7 天有效期。
2. 拖入 IPA，选择 USB 设备，Apple ID 与密码/双重认证验证码**由用户本人**在 Sideloadly 界面完成。
3. 安装后手机上：
   - 设置 → 通用 → VPN 与设备管理 → 信任对应开发者证书（手机需联网验证）；
   - iOS 16+：设置 → 隐私与安全性 → 开发者模式 → 打开并重启。
4. 重签后 bundle id 会带团队后缀（例如 `com.hghub.huangguo.<TEAMID>`）；同一后缀才能覆盖安装保留数据。
5. 已知坑：
   - 出现「无法验证 App 需要互联网连接」：关闭手机上的代理/VPN，保持联网后再信任；或换另一个 Apple ID 签名。
   - USB 无法识别：解锁亮屏、直连数据线、信任电脑并输入锁屏密码；仍不行还原位置与隐私或重启 usbmuxd。
6. 清理阶段已删除本机 Sideloadly 中的 HGhub 安装/存包记录与缓存 IPA，保留 Sideloadly 账号会话与签名证书。

## 6. 归档 IPA 产物（分支 `archive/ios-builds-20261216`）

| 文件 | 大小 (bytes) | SHA-256 |
| --- | ---: | --- |
| `HGhub_0.0.4_ios.ipa` | 5,557,916 | `a764acedf81bcef56c1c3fb78bb98c9df6be2a1f2dc67a70161342fee482cf63` |
| `HGhub_1.2.1_ios.ipa` | 3,386,283 | `5317fa7b92d7a067a180d21ef51b7c0efe25c1f4007edd55cfcc123e5d967239` |
| `HGhub_1.2.1_ios_autoplayfix.ipa` | 3,387,953 | `ab7518d4bae55a20a51b9c8397d9ea05d0484f6d1c348ec263c2ba0043ba623f` |
| `HGhub_1.2.1_ios_fixed.ipa` | 3,388,609 | `29b14d32311b25e8a0332c418195b189333dbe8c0d936115fd20d6e31b38e1ac` |
| `HGhub_1.2.1_ios_fixed2.ipa` | 3,389,654 | `ec6e876472023afebb8e51691dca6718057f16db71eb5bc25f57b32f5e38bafd` |
| `HGhub_1.2.1_ios_fixed3.ipa` | 3,389,094 | `2f30672ce92bc4c70330d5ccd2b34cd00bb0f460e23967ae2e0ff22d52666e6b` |
| `HGhub_1.2.1_ios_fixed4.ipa` | 3,389,416 | `a1b0e936df28cebbb06ce72ce5e6f2a3f286897669c5b899ac3b3d169611d308` |
| `HGhub_1.2.1_ios_fixed5.ipa` | 3,390,480 | `be584ca96bd44f0c7c1fe6d90470407a369266eace021e6586199df299ce2bf4` |

注：`HGhub_0.0.4_ios.ipa` 为上游新架构（空壳版），仅作对比归档，不要安装它替代 1.2.1。

## 7. 验证结论与遗留事项

**已验证**

- `pnpm build`、`cargo check` 通过；`cargo test` 41 通过、0 失败、5 默认跳过；手动跑通 3 项联网 Rust 测试。
- macOS 真源自动接播 1→2→3；Chromium 回归通过。
- 用户真机确认 iPhone 自动连播通过（`fixed5`）。
- 收藏分页自动化回归通过（24 条有序、取消收藏、失败重试、进入 Feed）。

**未完成/未验证**

- iPhone 上「我的收藏」滑过第 12 条的真机手动验收未见明确记录。
- 分类页 410 动态发现方案尚未实现，`fixed6` 未构建。
- 真实账户登录与写入接口未实测；Android 未做真机验证；缓冲故障注入测试仍超时。
- 上游接口/频道可能继续变化。

## 8. 清理与归档记录

- 清理阶段删除了本机：项目仓库（约 4.9GB，含 `src-tauri/target`、`node_modules`、`dist`、`docs/memory` 等）、5 个 macOS HGhub.app、应用数据/缓存/WebKit/CrashReporter、Trae 项目记忆与编辑器本地历史、Codex 项目目录与 HGhub 会话、Sideloadly 中的 HGhub 记录与缓存 IPA、Rust 工具链（`~/.cargo`、`~/.rustup`）。
- GitHub 保留：fork 仓库及 `fix/direct-api`、`v1.2.1-source`、tag、`archive/ios-builds-20261216`（IPA + 本会话归档）。
- 另有一条简短的 Trae 会话仅用于定位仓库路径与咨询分支合并，没有独立代码产出；`main` 保持 `v1.2.1` 未合并，成果全部在 `fix/direct-api`。
