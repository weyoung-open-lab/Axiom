# Axiom Agent

Axiom 是一款面向 Apple 芯片 Mac 的桌面智能体，支持项目会话、代码与文件操作、PDF 阅读、持续任务和可选的微信远程控制。

[下载安装包和 SHA-256 校验文件](https://github.com/weyoung-open-lab/Axiom/releases/latest)

## 安装与首次使用

1. 使用 Apple 芯片 Mac，最低部署目标 macOS 13.5。下载 DMG，将 Axiom 拖入 Applications，推出磁盘映像，再从应用程序打开。
2. 新建或选择项目文件夹。初次试用建议选择空目录，保留询问权限。
3. 在「设置 → 模型提供商」登录自己的账号或配置 API 密钥，也可以在会话输入 `/login`。选择模型后发送第一条消息。
4. 如需使用自建服务，请在本机 `~/.pi/agent/models.json` 配置兼容的模型提供商。应用与已有 Pi 安装共用默认配置目录。

应用内置 Axiom Agent、Node.js 和基于 PDFKit 的阅读工具，无需另装 npm 或 Homebrew。未附带模型权重、在线推理服务、账号或密钥。模型服务可能收费，图片理解能力取决于模型。

## 使用提示

- 在输入框旁点击「标准」可切换持续任务时限。停止后可在原会话输入 `/恢复`。持续任务需要 Mac 保持唤醒。
- 在设置中启用微信 Bot 后，用本人微信扫码并在 Mac 确认。可以发送「查看进度」「停止任务」或「新对话」。启用微信时关窗默认隐藏应用，按 ⌘Q 完全退出。
- 微信完全访问默认关闭。开启后，绑定账号可通过智能体执行命令、联网和修改本机文件。只给可信账号授权。微信传输的内容会经过微信服务，绑定凭据以本地用户可读的明文文件保存。
- 工具权限不构成系统沙箱。请审阅命令并备份重要文件。

## 验证与兼容性

这个版本使用本地临时签名，未经 Apple Developer ID 签名或公证。打开前请核对来源与校验值。若 macOS 拦截，确认信任后可在系统设置的「隐私与安全性」中查看「仍要打开」。受管理的设备可能需要管理员许可。

在下载目录执行以下命令核对安装包。

```sh
shasum -a 256 -c Axiom-Agent-18-macOS-arm64.dmg.sha256
```

## 上游与许可

此仓库用于分发应用和使用说明。Axiom 基于 [Pi GPUI](https://github.com/bytesbay/pi-gpui) 修改，内置的 Axiom Agent 基于 [Pi Coding Agent](https://github.com/earendil-works/pi) 1.10.0 定制。微信接入复用了腾讯 @tencent-weixin/openclaw-weixin 2.4.10 的部分模块。应用内含 Node.js 24.18.0。原作者版权及第三方许可见应用包 Contents/Resources、runtime 和 plugins 目录。
