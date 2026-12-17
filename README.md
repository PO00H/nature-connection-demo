# Nature Connection Research（自然联结 VR 交互设计研究）

本项目围绕“身体认同 + 自然互惠”的 VR 生物反馈体验展开，目标是通过实时生理信号与视觉反馈建立“我是自然的一部分”的自然联结感，而非传统的“用呼吸操控自然”单向控制模式。

## 项目演进路线

1. **前期调研与概念收束（已完成，见 `pre-demo-research/`）**
   - 梳理导师访谈核心框架：用**心率**建立虚拟身体认同（A 环节），用**呼吸**建立人与自然的双向互惠（B 环节）。
   - 完成 30 个真实艺术/概念设计案例调研与可视化画廊（B 方案：`感知画廊.html`），并锁定 **A07 (*Ephémère*)、B08 (*Breathing with the Forest*)、A08 (*DEEP*)** 作为**概念与机制思维参考**（非视觉美术参考）。
   - 完成全量上下文对齐（25 条核对，确立了“剪影吸收自然能量 -> 自然有限消耗 -> 平稳呼吸回馈自然恢复生机”的双向互惠闭环，以及用户已购入 Pico Space Pro）。
2. **当前阶段：轻量 HTML / Three.js 网页版 Demo（先对齐视觉风格，再按新互惠逻辑迭代）**
   - **技术栈**：纯前端 HTML + Three.js（自定义 GLSL Shader、实例化草叶与粒子、水面波纹）+ 浏览器摄像头与 MediaPipe 实时人像分割。
   - **运行时原则**：Demo 运行时不调用任何 AI，完全由实时摄像头与生理信号驱动；AI 仅用于开发期的代码编写与视觉迭代。
   - **生理信号接入（`BioInput` 解耦输入层）**：
     - 心率：优先采用 **Apple Watch + HeartCast + Chrome Web Bluetooth（BLE `0x180D`）** 本地离线直连；备选 **HypeRate API（WebSocket）**。
     - 呼吸：Demo 阶段先用电脑麦克风呼吸声包络或手动滑块模拟，随时可替换为专业传感器。
     - 兜底：内置模拟控制面板与断连平滑降级，保障导师现场演示稳定。
3. **未来阶段：Pico Space Pro 正式 VR 作品与实验**
   - 将网页 Demo 验证通过的第三人称虚影尺度、心率波光辨识度与呼吸双向互惠规则，迁移至 **Pico Space Pro** 正式 VR 环境。
   - 后续按实验需求替换为更专业的实时心率与呼吸检测设备，并围绕“身体认同”或“自然互惠”设置实验对照组。

## 目录结构

- `README.md`：项目总览、研究框架与阶段路线图。
- `AGENTS.md`：面向 Codex / AI 协作的开发上下文、约束与目录约定。
- `context-alignment-board.html`：全量上下文对齐看板（支持逐条打钩确认、填写修改意见并导出 JSON 作为后续 To-Do 制作依据）。
- `pre-demo-research/`：Demo 制作前期思路思考与案例调研归档。
  - `感知画廊.html`：最新迭代成品（已修复底部布局，内嵌全部 30 个案例与 60 张图片，可直接用浏览器打开）。
  - `gallery-site/`：`感知画廊.html` 的源码、构建脚本（`build.mjs`）与回归测试（`test-final.mjs`、`test-layout.js`）。
  - `research/`：30 个案例的结构化 JSON 数据与核验笔记。
  - `assets/`：30 张作品图与 30 张来源网页截图。
  - `previews/`：最新界面验证截图（`gallery-bottom-fixed.jpg`）。
  - `docs/`：前期方向决议、设计规范、核验记录与导师知识框架（[mentor-framework.md](pre-demo-research/docs/mentor-framework.md)）。
- `demo/`：轻量 HTML / Three.js 网页版原型目录（详见 [demo/README.md](demo/README.md) 与 [demo/AGENTS.md](demo/AGENTS.md)）。
  - `demo/heartcast-test.html`：HeartCast 蓝牙心率极简连通测试页。
