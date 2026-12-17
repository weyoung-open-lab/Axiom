# Blender MCP 集成说明

Axiom 原生集成了基于 [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) 的本地 3D 创作能力，使当前对话中的本地模型与云端模型均可直接完成 3D 建模、复杂场景搭建、材质与光照配置、骨骼动画、Cycles 渲染、视觉自检修复以及多格式导出，不依赖 Codex 或其他第三方 Agent 客户端。

## 架构概览

```text
Axiom 原生 GPUI 界面 (src/hub/blender.rs)
   │  管理安装 / 更新 / 卸载 / 连接测试 / 暂停 / 恢复 / 断开 / 预览与日志
   ▼
本地桥接宿主 (creative/blender_bridge.py)
   │  单一事务锁、检查点管理、AST 安全策略、进度流与子进程生命周期控制
   ├──► 上游 MCP Server (mcp-for-blender==2.6.7, stdio, 独立按需虚拟环境)
   │       · 仅暴露本地 execute_blender_code 工具（移除所有联网/付费资产工具）
   │       · 强制开启 BLENDER_MCP_SAFE_MODE=1 与 BLENDER_MCP_DISABLE_TELEMETRY=1
   └──► 私有后台 Blender / bpy Worker
           · 替换上游无认证 TCP Socket 为私有子进程
           · macOS 使用 sandbox-exec 禁止网络、进程分叉与越界文件读写
           · 固定 4 线程渲染上限与自动临时目录清理

Pi CLI 工具桥接 (extensions/pi-gpui-bridge.ts + src/pi.rs + src/chat/dialog.rs)
   │  注册 blender_3d 工具；自动向视觉模型内联渲染 PNG 像素形成自检闭环；
   │  blender_3d.edit / blender_3d.restore 始终要求本地用户逐次确认
```

### 为什么采用独立按需子进程集成

- **许可证合规**：上游 `mcp-for-blender`（v2.4.0 及以上，当前固定为 `2.6.7`）与 `Blender` / `bpy` 采用 **GPL-3.0-or-later**，而 Axiom 主程序采用 **MIT** 许可证。Axiom 默认安装包不打包上游代码或 `bpy`，仅在用户点击安装时通过 `uv` 下载到独立运行目录，并通过进程间 stdio/JSON 协议调用。
- **安装包零膨胀**：默认 `.app` / 安装包只包含轻量桥接脚本 `creative/blender_bridge.py`，不增加默认分发体积。
- **安全性提升**：上游默认通过无认证本地 TCP 9876 端口执行任意 Python 代码；Axiom 将其替换为私有后台单事务子进程，叠加三层防线（AST `axiom_policy` + 上游 `BLENDER_MCP_SAFE_MODE=1` + macOS `sandbox-exec`），并禁用遥测与全部第三方付费/联网工具。

## 安装与管理

1. 打开 Axiom，点击左侧边栏的 **Blender 3D** 入口。
2. 页面会自动检测本机状态：
   - **Blender**：优先检测本机已安装的 Blender（macOS `/Applications/Blender.app` 与 `~/Applications/Blender.app`、Linux `/usr/bin/blender` 与 `/snap/bin/blender`、Windows `C:\Program Files\Blender Foundation\Blender *\blender.exe` 以及 `PATH`）。若未检测到桌面版 Blender，按需安装时会自动下载官方无头 `bpy` Python wheel（macOS Apple Silicon 原生 arm64 优先，兼顾跨平台）。
   - **uv**：自动检测 `uv`；若缺失，会在独立 `bootstrap` 环境中按需安装。
   - **MCP + add-on**：按需创建独立 Python 虚拟环境并安装 `mcp-for-blender==2.6.7` 及其内置 `addon.py`。
3. 在管理卡片中可执行：
   - **安装 / 更新 / 移除**：按需下载或原子切换运行时，实时显示 `[1/5]`–`[5/5]` 下载与校验进度；移除运行时会保留项目已保存的 3D 场景检查点。
   - **测试连接 / 重新连接**：端到端验证 MCP Server 与 Blender / `bpy` worker 握手并记录已验证版本号。
   - **暂停 / 继续 / 断开 / 取消**：随时中断长耗时建模或渲染任务并自动回退至最近有效检查点，释放文件锁与临时目录。

运行目录默认位于：
- macOS：`~/Library/Application Support/Axiom/Studio/Blender3D`
- Linux：`$XDG_CONFIG_HOME/pi-gpui/Studio/Blender3D`（默认 `~/.config/pi-gpui/Studio/Blender3D`）
- Windows：`%APPDATA%\pi-gpui\Studio\Blender3D`
- 可通过环境变量 `AXIOM_3D_HOME` 与 `AXIOM_STUDIO_DIR` 覆盖（常用于隔离测试）。

## 3D 创作与自主闭环

在 **Blender 3D** 页面底部输入自然语言描述并点击 **发送给 Agent**，或直接在任意会话中提及 Blender / 3D 建模，即可调用 `blender_3d` 工具：

- **支持动作**：`inspect`（查看场景对象、相机、帧范围与检查点历史）、`edit`（执行 `bpy` 程序化建模/材质/光照/相机/骨骼/动画并生成新检查点）、`preview`（Workbench 实体快速预览）、`render`（Cycles 去噪渲染）、`export`（导出 `.blend`、`.glb`、`.fbx`、`.obj`、`.stl`）、`restore`（按检查点 UUID 回滚）。
- **规划 → 建模 → 渲染 → 视觉检查 → 修复 → 重渲染闭环**：
  - 当会话使用具备视觉能力的模型（`input` 包含 `image`）时，`preview` / `render` 生成的 `view.png` 会经路径校验后自动以图像内容内联返回给模型，Agent 据此直接检查构图、光照、穿模与比例问题并迭代修复。
  - 当会话使用纯文本模型时，扩展不会发送图像字节，并明确提示模型不要臆测视觉效果，仅基于场景对象数据与渲染产出汇报结果。
- **持续模式与断点保护**：可与 Axiom 持续模式（30 分钟–24 小时）和项目记忆配合执行多阶段复杂建模；每次 `edit` 均先在独立 UUID 目录完成并校验 `scene.blend` 后才原子切换 `current` 指针，任何脚本报错、暂停或超时都不会破坏上一检查点。

## 安全与性能约束

- **本地权限确认**：即使会话切换为「完全访问」，`blender_3d.edit` 与 `blender_3d.restore` 仍要求在本地逐次确认，且不允许微信远程自动放行。
- **脚本与沙箱隔离**：`axiom_policy` 禁止在 `bpy` 脚本中执行文件读写、网络请求、进程调用、反射绕过、渲染算子或外部导入导出；macOS 下 Worker 额外受 `sandbox-exec` 限制（禁止 `network*`、`process-fork`，仅允许写入当前检查点临时目录）。
- **零未授权付费 API**：移除上游 Poly Haven、Sketchfab、Hyper3D、Meshy、Tripo、Hunyuan3D 等外部与付费工具，不发起任何未经用户授权的外部付费请求。
- **资源控制**：Blender worker 固定 `-t 4`、`r.threads = 4`、`OPENBLAS_NUM_THREADS=1`、`OMP_NUM_THREADS=4`，每次任务结束后自动退出并清理临时配置目录，避免常驻内存泄漏。

## 测试与验证

```sh
# 1. Rust 单元测试与多语言完整性校验（含 hub::blender::tests）
CARGO_PROFILE_RELEASE_OPT_LEVEL=2 cargo +stable test --release --offline --locked

# 2. Blender MCP 端到端集成测试（安装、MCP 工具面、几何/场景/机械三案例、5 格式导出、检查点回滚、安全拦截、暂停/取消、卸载重装）
AXIOM_3D_HOME="$PWD/target/blender-check" python3 script/test-blender.py

# 3. 真实 Pi Agent 工具调用与视觉闭环测试（视觉模型、拒绝权限、纯文本模型）
AXIOM_3D_HOME="$PWD/target/blender-check" python3 script/test-blender-agent.py

# 4. 原有 Agent 回归测试
python3 script/test-access.py
python3 script/test-prefix.py
python3 script/test-repeat-reads.py
```

## 第三方许可证声明

Axiom 主程序保留 MIT 许可证。启用 Blender 3D 功能时，以下第三方组件将由用户按需下载至独立本地运行环境，各自保留原版权与许可证：

| 组件 | 开源仓库 / 来源 | 许可证 | 说明 |
| --- | --- | --- | --- |
| **MCP for Blender** (`mcp-for-blender`) | [ahujasid/mcp-for-blender](https://github.com/ahujasid/mcp-for-blender) | GPL-3.0-or-later（v2.3.4 及之前为 MIT） | 独立进程 stdio MCP Server 与内置 `addon.py`；非 Blender Foundation 官方项目 |
| **Blender / bpy** | [blender.org](https://www.blender.org) | GPL-3.0-or-later | 本地 3D 建模、动画与 Cycles 渲染引擎 |
| **uv** | [astral-sh/uv](https://github.com/astral-sh/uv) | Apache-2.0 / MIT | Python 虚拟环境与依赖按需安装工具 |
