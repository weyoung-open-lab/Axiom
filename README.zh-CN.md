[English](README.md) · **简体中文**

<p align="center">
  <img src="assets/axiom.png" width="108" height="108" alt="Axiom 应用图标">
</p>

<h1 align="center">Axiom Agent</h1>

<p align="center"><strong>在 Mac 上处理项目、创作图片和视频，用微信跟进任务。</strong></p>

<p align="center">
  <a href="https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-28/Axiom-Agent-28-macOS-arm64.dmg"><strong>下载 macOS 安装包 · 140 MB</strong></a>
  &nbsp; · &nbsp; <a href="https://github.com/weyoung-open-lab/Axiom/releases/latest">版本与校验文件</a>
  &nbsp; · &nbsp; <a href="https://github.com/weyoung-open-lab/Axiom/issues">反馈问题</a>
</p>

<p align="center">0.3.0 · Build 28 &nbsp; · &nbsp; Apple Silicon &nbsp; · &nbsp; macOS 13.5 及以上 &nbsp; · &nbsp; We Young Open Lab</p>

**[本地模型评测 · 2,670 条逐题数据和复算脚本](benchmarks/2026-12-17/)**

**[英文技术报告（PDF，30 页）](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-27/Axiom-Systems-27.pdf)** · [实验数据、LaTeX 源码与复算脚本](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-27/Axiom-Systems-27-Kit.zip)  
*Local Model Scheduling and Tool Use in a Multimodal Desktop Agent* — Yule Cai · WeYoung Open Lab

Axiom 是一款围绕项目文件夹工作的桌面智能体。你可以让它追踪代码里的问题、对照 PDF 核查论文数据，或在测试运行时从微信补充要求。任务和文件留在原来的 Mac 项目里，手机用来查看进度、处理审批和接收结果。

> [!IMPORTANT]
> **安装包内置智能体运行环境，模型由你选择。** 无需另装 Node.js、npm 或 Homebrew。首次使用需要登录模型提供商、填写自己的 API 密钥，或连接兼容的自建模型服务。使用云端模型可能产生费用。

[快速开始](#快速开始) · [本地模型](#单台-mac-运行本地模型) · [任务示例](#任务示例) · [微信遥控](#微信遥控) · [持续模式](#持续模式) · [权限与数据](#权限与数据) · [常见问题](#常见问题)

## 在聊天里换一种画风

先请 Axiom 生成小猫照片，再接着说“卡通风”。第二张图保留了洒满阳光的窗台。点击截图可放大查看工具调用，本地路径已遮挡。

| “帮我生成一张小猫照片” | “卡通风” |
|:---:|:---:|
| [![“帮我生成一张小猫照片”](assets/chat/kitten-tabby.png)](assets/chat/kitten-tabby.png) | [![“卡通风”](assets/chat/kitten-ginger.png)](assets/chat/kitten-ginger.png) |
| [![聊天截图 · “帮我生成一张小猫照片”](assets/chat/kitten-chat.png)](assets/chat/kitten-chat.png) | [![聊天截图 · “卡通风”](assets/chat/cartoon-chat.png)](assets/chat/cartoon-chat.png) |

## 创作工作室

![Axiom 图片生成界面，预览冰川河谷并设置画幅和格式](assets/image.png)

| 视频预览 | 作品画廊 |
| --- | --- |
| [![视频预览与播放控制](assets/video.png)](assets/video.png) | [![浏览和收藏本地作品](assets/gallery.png)](assets/gallery.png) |

从侧边栏选择「生成图片」或「生成视频」，在底部输入描述，选择画幅、格式和质量。生成时可以查看进度或停止任务。完成后直接在页面预览，也可以在画廊中收藏和回看。

[浏览 10 张图片和 10 段视频](assets/studio/README.zh-CN.md) · [下载原始作品与生成参数](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-27/Axiom-Studio-Examples-0.3.0-EN-ZH.zip)

样例在 Apple Silicon Mac 上以 Juggernaut XL v9 和 Wan 2.1 1.3B 生成。视频为 8 fps 无声输出，2× 视频采用 Lanczos 放大。长视频生成可能需要数十分钟。安装包包含基础运行环境，首次创作请在「模型中心」安装对应引擎、模型和配套权重。可选的 MLX-LM 和 MFLUX 安装需要 uv。

## 单台 Mac 运行本地模型

**16 GB Mac 建议从 3B–8B 的四位量化基座模型开始。** 在「模型中心」查看每个模型的内存建议。第一次生图可先试 512 × 512，视频可先选 1×、2 秒、快速。分辨率、视频时长和对话长度都会影响内存占用。

| 使用场景 | 生成期间的行为 |
| --- | --- |
| 16 GB 及以下，由 Axiom 管理本地模型 | 优化提示词后释放基座，再加载创作模型。任务结束后释放创作模型，重新加载活跃本地会话的基座。 |
| 超过 16 GB | 沿用原有的模型常驻策略。 |
| 云端服务或另一台电脑上的模型 | Axiom 不会关闭远程服务，缓存由服务端管理。 |

模型中心分别标注**最低内存**和**估算建议**。建议值根据权重大小和任务所需的额外空间估算。上下文长度、配套权重以及其他应用都会影响实际占用。Axiom 保留原有的思考设置和上下文上限。

<details>
<summary><strong>上轮对话如何恢复？查看缓存机制和实测结果</strong></summary>

KV 快照让兼容的语言模型复用已经计算过的对话前缀。本地 GGUF 对话需要兼容的 llama.cpp，程序会在 <code>/opt/homebrew/bin/llama-server</code> 或 <code>/usr/local/bin/llama-server</code> 查找服务程序。图片和视频使用单独的推理引擎。

磁盘可用空间超过 4 GiB 时，Axiom 会尝试在 <code>/tmp</code> 下仅限当前用户访问的目录中按会话暂存快照。每份上限为 1 GiB，可能包含敏感对话信息。尝试恢复后或会话正常关闭时，程序会删除快照。使用 MLX、权重变更、快照缺失或恢复失败时，模型会根据会话历史重新计算上下文。临时快照不能用作长期聊天备份。

测试使用 16 GB Apple 芯片 Mac，基座为 Qwen2.5 3B Instruct Q4_K_M，生图使用 Juggernaut XL v9 Q4_K_S，视频取消测试使用 Wan 2.1 1.3B Q4_K_S。

| 测试场景 | 实测结果 |
| --- | --- |
| 生图后追问 | 复用 505/526 个输入 token（96.0%），正确回忆测试口令。 |
| 两个会话间切换后返回 | 复用 395/396 个输入 token（99.7%）。 |
| 视频模型加载时取消 | 复用 395/396 个输入 token。 |
| 临时快照损坏 | 缓存命中为 0，仍能根据历史正确回答口令。 |

以上为单次缓存测试结果。其他对话的命中率取决于共同前缀，不能据此推算生成速度。

</details>

## 快速开始

1. **检查机型。** 打开  → 关于本机，确认芯片是 Apple M 系列。当前安装包仅面向 Apple 芯片 Mac。
2. **安装应用。** 下载并打开 DMG，把 Axiom 拖到 Applications，推出磁盘映像，再从「应用程序」打开。
3. **连接模型。** 在设置的模型提供商页面登录，或在会话中输入 `/login`。已有 Pi 用户可以沿用本机 `~/.pi/agent` 下的配置。使用自建服务时，参见[连接自建模型](#连接自建模型)。
4. **选择项目。** 添加一个只含测试文件的文件夹，新建会话，选择模型，把输入框下方的权限切到「只读」。
5. **发送第一条消息。** 在文件夹里放一份 `notes.txt`，试试下面的任务。

> 读取 notes.txt，列出三条待办事项。每一条都附上对应原文，没有写明的截止日期标为“未指定”。

核对回答里引用的原文。满意后，可以切换到「请求批准」，让它把结果保存为 `TODO.md`，体验一次文件写入审批。

<details>
<summary><strong>安装包校验与 macOS 首次打开提示</strong></summary>

本版使用本地临时签名，未经 Apple Developer ID 签名或公证。请从本仓库的 Releases 下载。将 [DMG](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-28/Axiom-Agent-28-macOS-arm64.dmg) 和 [校验文件](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-28/Axiom-Agent-28-macOS-arm64.dmg.sha256) 放在同一目录，在该目录执行以下命令。

```sh
shasum -a 256 -c Axiom-Agent-28-macOS-arm64.dmg.sha256
```

应看到文件名后跟 `OK`。如果校验失败，请重新下载。若 macOS 阻止启动，核对来源并确认信任后，可在「系统设置 → 隐私与安全性」查看「仍要打开」。受管理的 Mac 可能需要管理员许可。

</details>

## 任务示例

### 读论文，核查图表

把论文 PDF 加入会话，或者给出项目内的相对路径。可以直接用自然语言指定页码和问题。

> 阅读 paper.pdf 第 3 到 6 页，找出实验组和对照组的样本量，再核对第 5 页图表中的数值。按“指标、正文、图表、页码、是否一致”列成表格。看不清的地方标出来。

| 目的 | 可在消息中指定的读法 | 适用内容 |
| --- | --- | --- |
| 连续读几页 | `paper.pdf#text=3-6` | 带文字层的正文 |
| 定位关键词 | `paper.pdf#find=baseline` | 快速找到相关段落 |
| 查看整页画面 | `paper.pdf#page=5` | 图表、公式、扫描页，需要支持图片输入的模型 |

### 修改代码，验证结果

建议先使用「请求批准」，在运行命令和修改文件前检查具体操作。

> 先读 README 和测试配置，找到登录模块的测试入口。运行相关测试，定位第一处失败，做最小修改后重新验证。不要改动无关文件。最后列出修改的文件、执行过的命令和仍未通过的测试。

### 整理资料，保留原件

> 读取 reports 文件夹里的周报，按日期提取里程碑、负责人和未解决问题。把结果写入新文件 weekly-summary.md，不要覆盖已有文件。每一项都标明来源文件。

## 微信遥控

在 Mac 上打开 **设置 → 微信远程控制 → 启用微信 Bot**，用本人微信扫码，按手机提示操作，再回到 Mac 确认绑定。配对完成后，直接给 Bot 发消息即可。

首次对话会优先使用当前项目并新建会话。以后会尝试恢复上次选过的会话。如果有多个项目且无法判断目标，可发「项目列表」手动选择。

| 你想做什么 | 在微信里发送 |
| --- | --- |
| 直接开始 | 帮我检查项目里的 README，列出过时的安装步骤 |
| 运行中补充要求 | 只检查 macOS 部分，先别改文件 |
| 查看或停止任务 | `查看进度`、`停止任务` |
| 换个话题 | `新对话` |
| 在指定项目新建会话 | 先发 `项目列表`，再发 `/新建 1` |
| 回到已打开的会话 | 先发 `会话列表`，再发 `/切换 1` |
| 取回项目文件 | `把报告.pdf发给我`，需要在 Mac 上确认 |
| 限时工作 | `/持续 60 检查测试失败的原因并验证修复` |

**如何审批？** 关闭「微信任务完全访问」并开启「允许微信审批」。收到审批请求后，先核对操作内容，3 分钟内单独回复以下任一选项。

| 回复 | 效果 |
| --- | --- |
| `1` 或 `批准` | 仅允许本次操作 |
| `2` 或 `拒绝` | 拒绝本次操作 |
| `3` | 查看原始参数，之后仍需做决定 |

过长或含常见密钥字段的请求需要回到 Mac 确认。审批请用文字回复。开启传文件后，每次最多接收 3 个附件，单个不超过 20 MiB。语音消息依赖微信提供的文字转写。

> [!TIP]
> 微信启用后，关闭窗口默认会隐藏 Axiom。点击 Dock 图标可返回。按 ⌘Q 完全退出，或让 Mac 进入休眠，都会影响消息接收。离线期间的消息不会自动补执行。

## 默认模型

点击聊天框模型菜单中的 ☆，将该模型设为新会话默认值。再次点击 ★ 可取消。已有会话保留原模型。

## 持续模式

点击输入框旁的「标准」，依次切换 **30 分钟、1、3、6、12、24 小时**。微信端的 `/持续` 按分钟填写，对应 `30`、`60`、`180`、`360`、`720`、`1440`。

模型报告完成后，Axiom 每 5 分钟复查一次，直到设定时间结束。缺少状态标记时先核验，仍无法确认则显示「待核验」。请保持 Axiom 运行、Mac 唤醒。需要协助、连续失败或用户停止时，任务可提前结束。复查会产生额外模型请求。

- **补充要求**　运行中直接发送新消息。
- **暂停**　点击运行中的时长或停止按钮，微信可发「停止任务」。
- **恢复**　回到原会话输入 `/恢复`，先核对已有成果。恢复后会重新分配原先设定的时长。桌面和微信各自恢复由该入口发起的任务。

## 权限与数据

| 桌面权限 | 读取文件 | 写入、编辑和执行命令 |
| --- | --- | --- |
| 只读 | 允许 | 阻止 |
| 请求批准 | 允许 | 逐次确认 |
| 完全访问 | 允许 | 直接执行 |

**微信权限单独设置。** 新安装默认关闭微信完全访问。开启后，绑定账号可以要求智能体直接运行命令、联网和修改文件。桌面只读限制仍然有效。微信插件的文件回传功能会在 Mac 上单独请求确认。

工具权限不构成操作系统沙箱。读取的内容可能发送到你选择的模型服务，微信消息和回传结果会经过微信服务。处理敏感材料前，请确认服务提供商和项目的授权范围。

<details>
<summary><strong>本机配置和数据位置</strong></summary>

| 路径 | 内容 |
| --- | --- |
| `~/.pi/agent/` | 默认模型配置、登录信息及会话目录 |
| `~/Library/Application Support/Axiom/settings.json` | 桌面应用设置 |
| `~/Library/Application Support/Axiom/Goals/` | 持续任务的本地断点 |
| `~/Library/Application Support/Axiom/Weixin/` | 微信绑定文件和已接收附件 |

微信绑定凭据与任务断点以明文保存在本机。请勿将这些目录上传至公开仓库。解除绑定会清除本机绑定凭据，已下载附件仍保留在 `Inbox`。

</details>

## 连接自建模型

在 `~/.pi/agent/models.json` 中配置兼容的提供商，确保服务地址能从运行 Axiom 的 Mac 访问。先备份已有配置，按服务商文档核对模型 ID、接口类型和认证方式。

配置完成后重新打开会话，选中目标模型，先测试短对话，再测试一次文件读取。能正常聊天的模型服务也可能缺少工具调用或图片输入支持。

## 常见问题

**打开后没有模型可选怎么办？**

安装包没有附带模型权重或共享密钥。先用 `/login` 登录，再检查服务商账号是否有目标模型的访问权限。

**PDF 可以打开，为什么读不到正文？**

扫描件可能没有文字层。切换到支持图片输入的模型，指定 `#page=页码` 查看页面。页码从 1 开始。

**微信提示已连接，为什么没有结果？**

先发送「查看进度」。如果在等待确认，检查 Mac 上的审批窗口。若没有回复，请确认 Axiom 仍在运行、Mac 保持唤醒、微信 Bot 已开启。重新扫码时还需在 Mac 上确认绑定。

**如何报告问题？**

请在 [Issues](https://github.com/weyoung-open-lab/Axiom/issues) 提供 macOS 版本、芯片型号、Axiom 构建号、复现步骤和预期结果。截图请遮挡二维码、账号、密钥及私人文件路径。

## 上游与许可


此仓库用于分发应用和使用说明。Axiom 基于 [Pi GPUI](https://github.com/bytesbay/pi-gpui) 修改，内置的 Axiom Agent 基于 [Pi Coding Agent](https://github.com/earendil-works/pi) 1.10.0 定制。微信接入复用了腾讯 @tencent-weixin/openclaw-weixin 2.4.10 的部分模块。应用内含 Node.js 24.18.0。原作者版权及第三方许可见应用包 Contents/Resources、runtime 和 plugins 目录。
