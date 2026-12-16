# 安装与保全会话要点（Codex）

对应会话：通过 USB 安装 HGhub IPA（含后续会话保全总结）
说明：已脱敏，不包含 Apple ID、设备 UDID、签名证书等敏感信息。

## 1. 环境与约束

- 本机 macOS arm64，仅有 CommandLineTools，无完整 Xcode（`xcodebuild`/`xcrun devicectl`/`simctl` 不可用）→ iOS 包只能通过 GitHub Actions 云构建，安装走 Sideloadly。
- 目标：把未签名的 `HGhub_1.2.1_ios.ipa`（bundle id `com.hghub.huangguo`，版本 1.2.1，最小 iOS 15.0，arm64）安装到 USB 连接的 iPhone 并验证能启动。
- 约束：不修改源码、不重新构建 IPA；Apple ID 密码与验证码必须由用户本人在 Sideloadly 界面输入；逐步操作并每步复测设备连接。

## 2. 安装路线

| 设备条件 | 路线 |
| --- | --- |
| iOS ≤ 16.6.1 或 17.0 且已安装 TrollStore | AirDrop IPA 到手机，用 TrollStore 打开导入，永久安装 |
| 其他版本（含 iOS 16+ 新系统） | Sideloadly + 免费 Apple ID（7 天有效期），重签后 bundle id 带团队后缀；同后缀可覆盖安装保留数据 |

## 3. USB 连接排查顺序

若设备列表为空：

1. 解锁 iPhone 并保持亮屏；
2. 数据线直连 Mac（不要经 Hub/扩展坞），重新插拔；
3. 手机弹「要信任此电脑吗」→ 信任并输入锁屏密码；
4. 仍无反应：设置 → 通用 → 传输或还原 iPhone → 还原 → 还原位置与隐私，再重新插拔；
5. 必要时重启 usbmuxd：`sudo launchctl kickstart -k system/com.apple.usbmuxd`。

可通过 usbmuxd Unix Socket 发送 `ListDevices` plist 请求用 Python 脚本确认设备是否被识别。

## 4. Sideloadly 安装与首次启动

1. 打开 Sideloadly，确认 IPA、目标设备，选择签名的 Apple ID；
2. 用户本人输入 Apple ID 密码与双重认证验证码，点击 Start，等待显示 Done 100%；
3. 首次启动可能依次遇到：
   - **不受信任的开发者**：设置 → 通用 → VPN 与设备管理 → 开发者 App → 选择对应 Apple ID → 信任「…」，确认信任（手机需保持联网）；
   - **无法验证 App 需要互联网连接**：关闭手机代理/VPN，保持联网后再试，或改用另一个 Apple ID 重新签名；
   - 启用开发者模式：设置 → 隐私与安全性 → 开发者模式 → 打开并重启；
4. 通过设备应用清单可进一步确认 App 已安装（不能只看 Sideloadly 的 Done）。

## 5. 安装后网络问题经验

- 当时设备上安装代理工具（Shadowrocket）时「全局路由」为「配置」，HGhub 请求可能仍走直连，出现连接被重置（`os error 54`）；切到「代理」模式并强杀重开 App 后可排查分流影响。
- iOS 端 Rust `reqwest` 不读取系统代理；若首页报 TLS 握手失败/连接重置：
  1. App 内「设置 → 线路」尝试固定线路或镜像；
  2. 仍不行再让手机走 TUN 模式 VPN/代理。
- Mac 上的 Clash 不会自动代理 iPhone 流量，两者需分别配置。
- 本次历史证据只确认「已安装、能启动」，当时首页加载/播放尚未成功；后续 11 月 27 日之后的提交才修复直连接口与播放问题（见 `handoff.md`）。

## 6. 会话保全结论（历史记录）

- 该会话曾于 2026-12-03 做过一次完整的「归档前保全与总结」：
  - 保留 8 条编号用户原话、原始会话日志、工具事件、两张截图附件、当时发现的 6 个 IPA（含版本与 SHA-256）以及仓库快照；
  - 核验了 IPA 完整性、原话回源比对与本地 Git 恢复读取。
- 这些本地档案已在 2026-12-16 的清理中删除（含账号/设备标识等敏感信息，不适合上传公开仓库）；其中 IPA 与有效技术经验已分别归档到 `archive/ios-builds-20261216` 的 `artifacts/` 与本目录文档。
- 该会话阶段结论：**HGhub 1.2.1 安装成功、可启动**；后续的接口直连、收藏分页、iOS 自动连播修复由主开发会话与审查会话完成并验证。
