**English** · [简体中文](README.zh-CN.md)

<p align="center"><img src="assets/axiom.png" width="108" alt="Axiom app icon"></p>

<h1 align="center">Axiom Agent</h1>

<p align="center"><strong>Work on a project, generate images, video, and Blender 3D scenes on your Mac, and follow up from WeChat.</strong></p>

<p align="center">
  <a href="https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-30/Axiom-Agent-30-macOS-arm64.dmg"><strong>Download for Mac · Apple Silicon</strong></a>
  &nbsp; · &nbsp; <a href="https://github.com/weyoung-open-lab/Axiom/releases/latest">Release notes and checksum</a>
  &nbsp; · &nbsp; <a href="https://github.com/weyoung-open-lab/Axiom/issues">Report an issue</a>
</p>

<p align="center">0.3.0 · Build 30 &nbsp; · &nbsp; Apple Silicon &nbsp; · &nbsp; macOS 13.5 or later &nbsp; · &nbsp; We Young Open Lab</p>

## Built with Axiom · Hall of Supreme Harmony in 3D point clouds

In this Axiom session, a user attached an architectural reference and asked Qwen4 35B A3B to model it in Blender. The exported `.blend` scene contains **524 objects**. Click the final render to open it at 1400 × 1050.

[![Final street view with stacked balconies, vertical timber fins and a cantilevered glass volume](assets/blender/final.png)](assets/blender/final.png)

| 01 · Slabs and columns | 02 · Facade and windows | 03 · Materials and lighting |
|:---:|:---:|:---:|
| ![Structural preview](assets/blender/structure.png) | ![Facade preview](assets/blender/facade.png) | ![Material study](assets/blender/materials.png) |

These images come from **two Workbench previews and ten Cycles renders** of the same scene in Blender 5.3.1. The first two previews show the open frame filling in with windows. Compare the material study with the final image to see how the sky, entrance lighting and plaza paving changed.

**Try it yourself.** Open **Blender 3D** in the sidebar, install MCP on demand and test the connection. Attach a reference image to a chat and try this prompt.

> Model the modern building in the reference. Check floor heights and overhangs in a solid preview before adding glass, timber cladding and entrance lights. Render a street corner view, check the exposure and paving scale, make corrections, then render again and export an editable .blend file.

Axiom calls Blender locally through `blender_3d`. Both local and cloud models can use the tool if they support tool calls. Visual checks require image input. If you select a cloud model, the provider may receive references and rendered previews.

The panel detects Blender and uv and lets you update or remove MCP, pause, resume and disconnect. Each successful edit saves a checkpoint. Export to `.blend`, GLB, FBX, OBJ or STL. Script edits and checkpoint restores require desktop confirmation even with Full access. [Setup, permissions and licensing](docs/BLENDER_MCP.md)

## Built with Axiom · Hall of Supreme Harmony

**[Explore the hall in 3D](https://weyoung-open-lab.github.io/Axiom/taihe/)** · [Download the offline HTML](https://raw.githubusercontent.com/weyoung-open-lab/Axiom/main/assets/taihe/index.html) · [View source](assets/taihe/index.html)

[![The Hall of Supreme Harmony in a browser with section and material controls](assets/taihe/preview.png)](https://weyoung-open-lab.github.io/Axiom/taihe/)

We asked Axiom to reconstruct the main ceremonial hall of Beijing’s Forbidden City in one offline HTML file. The scene uses 209,816 points across 15 component groups and five materials. Drag to rotate and scroll to zoom. Hide the glazed tiles, pull the structure apart, then slide a section through the roof to reveal the columns below.

This procedural illustration simplifies dimensions and ornamentation. The controls are in Chinese. Use a desktop browser with WebGL. No Axiom installation is required.

**[Local evaluation · 2,670 item outcomes and verification script](benchmarks/2026-12-17/)**

**[Technical report · 33 pages](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-28/Axiom-Technical-Report-2026-12-17.pdf)** · 2026-12-17

*Local Model Scheduling and Tool Use in a Multimodal Desktop Agent* — Yule Cai · WeYoung Open Lab

Axiom works in a project folder you choose. Ask it to track down a failing test, compare a figure against the text of a paper, or turn a set of weekly reports into a summary with sources. While the Mac runs the task, you can send follow-up instructions, review actions, and receive results in WeChat.

> [!IMPORTANT]
> Axiom includes the agent runtime. You supply the model. Sign in to a provider, enter your own API key, or connect a compatible self-hosted service. Cloud providers may charge for usage. You can start chatting without installing Node.js, npm, or Homebrew.

[Blender 3D](#blender-3d-mcp) · [Project memory](#project-memory) · [File access](#file-access) · [Local model benchmarks](#local-model-benchmarks) · [Quick start](#quick-start) · [Studio](#studio) · [Local models](#local-models-on-one-mac) · [Example tasks](#example-tasks) · [WeChat](#wechat) · [Persistent mode](#persistent-mode) · [Permissions and data](#permissions-and-data) · [FAQ](#faq)

## Blender 3D (MCP)

### From a reference image to an editable building

In this Axiom session, a user attached an architectural reference and asked Qwen4 35B A3B to model it in Blender. The exported `.blend` scene contains **524 objects**. Click the final render to open it at 1400 × 1050.

[![Final street view with stacked balconies, vertical timber fins and a cantilevered glass volume](assets/blender/final.png)](assets/blender/final.png)

| 01 · Slabs and columns | 02 · Facade and windows | 03 · Materials and lighting |
|:---:|:---:|:---:|
| ![Structural preview](assets/blender/structure.png) | ![Facade preview](assets/blender/facade.png) | ![Material study](assets/blender/materials.png) |

These images come from **two Workbench previews and ten Cycles renders** of the same scene in Blender 5.3.1. The first two previews show the open frame filling in with windows. Compare the material study with the final image to see how the sky, entrance lighting and plaza paving changed.

**Try it yourself.** Open **Blender 3D** in the sidebar, install MCP on demand and test the connection. Attach a reference image to a chat and try this prompt.

> Model the modern building in the reference. Check floor heights and overhangs in a solid preview before adding glass, timber cladding and entrance lights. Render a street corner view, check the exposure and paving scale, make corrections, then render again and export an editable .blend file.

Axiom calls Blender locally through `blender_3d`. Both local and cloud models can use the tool if they support tool calls. Visual checks require image input. If you select a cloud model, the provider may receive references and rendered previews.

The panel detects Blender and uv and lets you update or remove MCP, pause, resume and disconnect. Each successful edit saves a checkpoint. Export to `.blend`, GLB, FBX, OBJ or STL. Script edits and checkpoint restores require desktop confirmation even with Full access. [Setup, permissions and licensing](docs/BLENDER_MCP.md)

## Built with Axiom · Steel Vanguard

**[Play in your browser](https://weyoung-open-lab.github.io/Axiom/fps/)** · [Watch the automated demo](https://weyoung-open-lab.github.io/Axiom/fps/?demo=1)

We asked Axiom to build a detailed first-person shooter. In persistent mode, Axiom used Qwen4 35B on a ThinkBook to write the game, run it in headless Chromium and check the rendered scene across iterations. The result runs in your browser with Three.js. You don't need Axiom or a model to play.

[![Steel Vanguard gameplay with a rooftop arena at dusk, a minimap and the first wave of enemies](assets/steel-vanguard.png)](https://weyoung-open-lab.github.io/Axiom/fps/)

On a desktop browser with WebGL, click **DEPLOY**. Move with **WASD**, aim with the mouse, left-click to fire and press **R** to reload. Press **Esc** to release the mouse.

## Two prompts, two styles

Ask for a kitten photo, then follow up with “Cartoon style” in the same chat. Axiom keeps the sunny windowsill in the second scene. Select either screenshot to inspect the tool calls. Local paths are hidden.

| “Generate a photo of a kitten.” | “Cartoon style.” |
|:---:|:---:|
| [![“Generate a photo of a kitten.”](assets/chat/kitten-tabby.png)](assets/chat/kitten-tabby.png) | [![“Cartoon style.”](assets/chat/kitten-ginger.png)](assets/chat/kitten-ginger.png) |
| [![Chat excerpt · “Generate a photo of a kitten.”](assets/chat/kitten-chat.png)](assets/chat/kitten-chat.png) | [![Chat excerpt · “Cartoon style.”](assets/chat/cartoon-chat.png)](assets/chat/cartoon-chat.png) |

## Studio

![Axiom showing a generated aerial view of a glacial river above the prompt, aspect ratio, and file format controls](assets/image.png)

| Video preview | Gallery |
| --- | --- |
| [![Play a generated clip of a misty forest](assets/video.png)](assets/video.png) | [![Browse and favorite local artwork](assets/gallery.png)](assets/gallery.png) |

The screenshots show the Chinese interface. In the sidebar, open Model Center (模型中心) to install the engine, model, and companion weights for your workflow. Choose Generate Image (生成图片) or Generate Video (生成视频). Enter a prompt at the bottom, then pick an aspect ratio, output size, format, and quality preset. You can track progress, stop a job, preview the result, or save a favorite in the gallery.

[Explore 10 images and 10 videos](assets/studio/README.md) · [Download the originals and generation settings](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-27/Axiom-Studio-Examples-0.3.0-EN-ZH.zip)

We generated these examples on Apple Silicon using Juggernaut XL v9 and Wan 2.1 1.3B. Video exports are silent at 8 fps. The 2× option uses Lanczos upscaling. Longer clips can take tens of minutes to render. The optional MLX-LM and MFLUX installers require `uv`.

## Local models on one Mac

**On a 16 GB Mac, start with a 3B–8B four-bit language model.** Open Model Center to check the memory estimate for each model. For a first render, try a 512 × 512 image or a two-second video at 1× on Quick. Larger frames, longer clips, and longer conversations can increase memory use.

| Your setup | What happens during generation |
| --- | --- |
| Axiom-managed local model, up to 16 GB | After prompt optimization, Axiom releases the language model before loading the renderer. It releases the renderer and reloads the active local chat model when the job ends. |
| More than 16 GB | Axiom keeps the usual model residency behavior. |
| Cloud service or a server on another computer | Axiom leaves that server running. Its cache policy is independent. |

Model Center shows a **minimum** and a **recommended estimate**. The estimate uses weight size and an allowance for the workload. Actual use depends on context length, companion weights, and other apps. Axiom keeps your thinking settings and context limit unchanged.

<details>
<summary><strong>How conversation caching works and what we tested</strong></summary>

A KV snapshot lets a compatible language model reuse the part of the conversation it has already processed. Local GGUF chat requires a compatible llama.cpp <code>llama-server</code> at <code>/opt/homebrew/bin/llama-server</code> or <code>/usr/local/bin/llama-server</code>. The image and video engine is separate.

Axiom writes a temporary, per-session snapshot in a user-only directory under <code>/tmp</code> when more than 4 GiB is free. Each snapshot is limited to 1 GiB and may contain sensitive conversation data. Axiom removes it after a restore attempt or normal session shutdown. MLX sessions, changed weights, missing snapshots, and failed restores use the conversation history to recompute the context. A snapshot is not a permanent chat backup.

We tested Qwen2.5 3B Instruct Q4_K_M on a 16 GB Apple Silicon Mac with Juggernaut XL v9 Q4_K_S for images and Wan 2.1 1.3B Q4_K_S for video cancellation.

| Test | Observed result |
| --- | --- |
| Ask a follow-up after generating an image | 505 of 526 input tokens reused (96.0%). The model recalled the test phrase. |
| Return to a conversation after switching chats | 395 of 396 input tokens reused (99.7%). |
| Cancel while loading the video model | 395 of 396 input tokens reused. |
| Corrupt the temporary snapshot | 0 cached tokens. The model still recalled the phrase from history. |

These are individual cache measurements. They do not predict generation speed or guarantee a hit rate for other prompts.

</details>

## Local model benchmarks

**Try Qwen3.5 4B first on a 16 GB Mac.** Across the same 840 tool questions, 4B passed six fewer items than 9B and reduced median request time by about 42%. The models differed on 52 items. Only 9B passed 29 of them, while only 4B passed the other 23.

| Model | BFCL subset | Correct abstentions | Median | P95 | File tasks |
|---|---:|---:|---:|---:|---:|
| Qwen3.5 9B | 735/840 (87.50%) | 176/240 | 14.58 s | 31.18 s | 50/50 |
| Qwen3.5 4B | 729/840 (86.79%) | 171/240 | 8.49 s | 17.55 s | 50/50 |
| LFM3-VL 2B | 645/840 (76.79%) | 98/240 | 2.92 s | 7.06 s | 50/50 |

**Reading the results.** LFM responded fastest and is worth trying for tightly specified extraction tasks. On the 240 questions where no tool was needed, it hit the output limit 100 times and proposed 42 unwanted calls. Both count as failures. All three models passed the direct read, index lookup and retry tasks. These short tests cannot establish unattended reliability over hours.

**Test conditions.** Each Q4_K_M model ran separately on the same Apple M4 with 16 GiB of memory. The BFCL V4 subset covers Simple Python, Multiple and Irrelevance. Latencies include failed requests and exclude startup. The 8,192-token context and 512-token output cap apply to this evaluation only.

[Report pages 28–30](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-28/Axiom-Technical-Report-2026-12-17.pdf#page=28) · [Item data and verification](benchmarks/2026-12-17/) · [Set a default model](#default-model)

## Quick start

1. Open **Apple menu → About This Mac** and check that you have an Apple M-series chip and macOS 13.5 or later.
2. Open the [DMG](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-30/Axiom-Agent-30-macOS-arm64.dmg), drag Axiom to Applications, eject the disk image, then launch Axiom from Applications.
3. Sign in under model providers in Settings or type `/login` in a chat. Existing Pi users can reuse their configuration in `~/.pi/agent/`. You can also [connect a self-hosted model](#self-hosted-models).
4. Add a folder containing a test file named `notes.txt`. Start a chat, choose a model, and set the permission control under the prompt to **Read only**.
5. Try this request.

> Read notes.txt and list three action items. Quote the line that supports each one. If a deadline is missing, write “unspecified.”

Check the quotes against the file. To try a write approval, switch to **Ask for approval** and ask Axiom to save the list as `TODO.md`.

<details>
<summary><strong>Verify the download and open Axiom for the first time</strong></summary>

This build uses an ad hoc signature. It has no Apple Developer ID signature or Apple notarization. Download the disk image and its [SHA-256 file](https://github.com/weyoung-open-lab/Axiom/releases/download/v0.3.0-30/Axiom-Agent-30-macOS-arm64.dmg.sha256) from this repository. In the folder containing both files, run

```sh
shasum -a 256 -c Axiom-Agent-30-macOS-arm64.dmg.sha256
```

Look for the filename followed by `OK`. If verification fails, discard the download and try again. If macOS blocks the app, verify the source and decide whether you trust it before using **System Settings → Privacy & Security → Open Anyway**. Managed Macs may require administrator approval.

</details>

## Example tasks

### Check a figure in a paper

Attach a PDF or give its relative path in the project.

> Read pages 3–6 of paper.pdf. Find the sample sizes for the treatment and control groups. Compare them with the figure on page 5. Make a table with the metric, text value, figure value, page, and whether they agree. Flag anything you cannot read.

| Goal | Reference | Best for |
| --- | --- | --- |
| Read a range | `paper.pdf#text=3-6` | Pages with selectable text |
| Find a term | `paper.pdf#find=baseline` | Locating relevant passages |
| Inspect a page as an image | `paper.pdf#page=5` | Charts, equations, and scans with a vision-capable model |

### Fix a failing test

Choose **Ask for approval** to review commands and changes as you go.

> Read the README and test configuration. Find and run the login tests. Identify the first failure, make the smallest relevant change, and rerun the tests. Leave unrelated files alone. List the files changed, commands run, and any remaining failures.

### Summarize reports while keeping the originals

> Read the weekly reports in reports/. Group milestones, owners, and unresolved issues by date. Cite a source file for each entry. Write the result to a new weekly-summary.md without overwriting any existing file.

## WeChat

On your Mac, open **Settings → WeChat Remote Control → Enable WeChat Bot**. Scan the QR code with your own WeChat account, follow the prompts on your phone, and confirm pairing on the Mac. Send a message to the bot.

Axiom first tries to start a chat in the current project. Later it tries to restore the last chat you selected. If the destination is unclear, send `项目列表` to choose a project.

You can describe tasks in English. Copy the Chinese control commands below exactly as shown. Replace the example number with the project or chat number you want.

| Action | Message |
| --- | --- |
| Start work | Review the README and list outdated installation steps. |
| Refine the request | Only check macOS instructions. Leave the files unchanged. |
| Check progress or stop | `查看进度` or `停止任务` |
| Start a new chat | `新对话` |
| Start in a specific project | Send `项目列表`, then `/新建 1` |
| Switch to an open chat | Send `会话列表`, then `/切换 1` |
| Request a file | `把报告.pdf发给我` requests 报告.pdf. Confirm on the Mac. |
| Set a time limit | `/持续 60 Investigate the failing tests and verify the fix` |

To review actions on your phone, turn off full access for WeChat tasks and enable WeChat approvals. Check the proposed action, then send one reply as a separate text message within three minutes.

| Reply | Effect |
| --- | --- |
| `1` or `批准` | Allow this action once |
| `2` or `拒绝` | Deny this action |
| `3` | Inspect the full arguments before deciding |

Long requests and requests containing common credential fields require confirmation on the Mac. With file transfers enabled, you can send up to three attachments per message, each up to 20 MiB. Voice input depends on WeChat transcription.

> [!TIP]
> With WeChat enabled, closing the window normally hides Axiom. Click its Dock icon to return. Keep the Mac awake and Axiom running. Quitting with ⌘Q interrupts delivery. Offline messages do not run automatically when you reconnect.

## Default model

Click ☆ beside a model in the chat picker to use it for new chats. Click ★ to clear the preference. Existing conversations keep their model.

## Project memory

**Off by default.** Open a project, go to **Settings → Project memory**, check the displayed project path and click **Enable**. Enter a convention you want to carry into future chats and click **Save**. For example:

> Use English labels in paper figures. Keep sources in figures/src and check units before export.

Only notes you save manually become project memory. Axiom stores them locally and includes them in future requests to the selected model, including remote providers, while enabled. Keep credentials and sensitive information out of notes. Disabling stops future inclusion and keeps the local copy. You can export saved notes as text or clear them. Clearing cannot recall messages already sent.

## File access

Try “Find files with config in the name, read four small configuration files in parallel and summarize the differences.” Session permissions still apply.

- `project_files` searches filenames and refreshes the index by directory. Searches skip hidden entries, dependency folders and selected build directories and return up to 80 matches.
- Each batch reads up to four independent UTF-8 files of at most 8 KiB each. Use `read` with an offset and limit for larger files. Cached reads check file metadata for changes.
- In PDF-enabled sessions, request `paper.pdf#text=2-4` to read a page range. After initial text extraction, the reader can seek directly to the cached byte range.

## Persistent mode

Click **Standard** beside the prompt and drag the slider from **30 minutes to 24 hours**. Release to apply or scroll for one-minute adjustments. WeChat accepts fixed durations in minutes (`30`, `60`, `180`, `360`, `720`, `1440`). Try `/持续 60 Investigate failing tests and verify the fix`.

After the first delivery, Axiom looks for a measurable improvement within the original scope. When progress stalls it can switch to five-minute checks. Checkpoints track up to eight recently edited files. Keep Axiom open and the Mac awake. Checks consume model requests. Requests for help, repeated failures and manual stops can end a run early.

- **Adjust** the task by sending a follow-up while it runs.
- **Pause** by clicking the stop button, or send `停止任务` in WeChat.
- **Resume** from the original chat with `/恢复`. Review prior results first. Resuming starts a fresh time budget of the original length. Use the same channel where you started the task.

**WeChat example · 12 hours of read-only monitoring**

> /持续 720 Check the project test logs. List failing tests once, then report only new failures or recoveries. Do not edit files, rerun tests or send external messages.

**Monitoring** means the current work finished and Axiom is waiting for the next check. **Awaiting verification** means a review could not confirm the outcome. The twelve-hour boundary was tested with a simulated clock. A continuous twelve-hour live run remains unverified.

## Permissions and data

| Desktop mode | Read files | Write, edit, or run commands |
| --- | --- | --- |
| Read only | Allowed | Blocked |
| Ask for approval | Allowed | Confirm each action |
| Full access | Allowed | Run immediately |

WeChat has separate permissions. Full access for WeChat starts disabled on a fresh install. Enabling it lets the paired account request commands, network access, and file changes directly. Desktop read-only restrictions still apply. Sending a project file back through WeChat requires separate confirmation on the Mac.

Tool permissions do not provide an operating-system sandbox. Your chosen model provider may receive file contents. WeChat processes messages and returned results. Check the permissions for your project and provider before working with sensitive data.

<details>
<summary><strong>Local files and settings</strong></summary>

| Location | Contents |
| --- | --- |
| `~/.pi/agent/` | Default model settings, sign-in information, and sessions |
| `~/Library/Application Support/Axiom/settings.json` | Desktop settings |
| `~/Library/Application Support/Axiom/Goals/` | Persistent task checkpoints |
| `~/Library/Application Support/Axiom/Weixin/` | Pairing data and received files |

Axiom stores pairing credentials and checkpoints locally in plain text. Keep these directories out of public repositories. Unpairing removes the local credentials. Downloaded files remain in `Inbox`.

</details>

## Self-hosted models

Back up `~/.pi/agent/models.json` before editing it. Add a compatible provider using the model ID, API type, and authentication method for your server. Check that your Mac can reach the endpoint.

Reopen the chat, select the model, and try a short conversation followed by a file read. Tool calls and image input depend on the model and server.

## FAQ

**Why is the model list empty?**

The installer includes neither model weights nor shared credentials. Sign in with `/login` and check that your provider account has access to the model.

**Why can I open a PDF but get no text?**

Scans may lack a text layer. Use a model that accepts images and request `#page=5` to inspect page 5. Page numbering starts at 1.

**Why does WeChat show a connection but no result?**

Send `查看进度` and check the Mac for a pending approval. If there is no reply, check that the Mac is awake, Axiom is running, and the bot is enabled. Confirm any new pairing on the Mac after scanning.

**How do I report a problem?**

[Open an issue](https://github.com/weyoung-open-lab/Axiom/issues) with your macOS version, chip, Axiom build, steps to reproduce, and expected behavior. Hide QR codes, account details, keys, and private paths in screenshots.

## Credits and licenses

We Young Open Lab distributes the app and its documentation here. Axiom builds on [Pi GPUI](https://github.com/bytesbay/pi-gpui). Axiom Agent adapts [Pi Coding Agent](https://github.com/earendil-works/pi) 1.10.0. The WeChat integration uses components from Tencent’s `@tencent-weixin/openclaw-weixin` 2.4.10. Optional local 3D creation invokes `mcp-for-blender` (`GPL-3.0-or-later`, installed on demand via `uv`, not bundled in the installer) and a local Blender (`GPL-3.0-or-later`) installation as separate subprocesses. The app includes Node.js 24.18.0. See `Contents/Resources` and its `runtime`, `studio`, and `plugins` directories inside the app bundle for copyright notices and third-party licenses.
