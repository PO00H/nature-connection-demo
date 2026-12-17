# AGENTS.md

本文件为协作开发本项目（`nature-connection-research`）的上下文与工作约定。

## 1. 研究目标与设计边界（不可偏离）

- **核心命题**：探索 VR 中的“自然联结（Nature Connectedness）”，让用户感受到“我是自然的一部分”，而不是“我通过呼吸控制天气/关卡”。
- **A 环节（身体认同 / 心率驱动）**：
  - 第三人称观察由摄像头实时提取的用户轮廓虚影（包含佩戴设备时的轮廓形态），让用户感到“画中那个人就是我”。
  - 轮廓边缘的光晕/波光随实时心率（BPM）产生清晰可辨认的扩散节律，避免过度花哨导致看不出心跳对应关系。
- **B 环节（自然互惠 / 呼吸驱动）**：
  - 采用**“依赖吸收 -> 资源有限 -> 呼吸回馈 -> 共同维系”**的双向互惠闭环：剪影不能凭空稳定存在，需要吸收自然能量来维持；自然能量并非取之不尽，单向索取会逐渐黯淡/枯萎；用户平稳呼吸时呼出气息回馈自然，使其恢复生机并继续反哺剪影。
  - 避免退化成“呼吸稳 -> 天放晴/长花、呼吸乱 -> 刮风打雷”的单向操控或游戏惩罚；自然衰弱应以温和、有机的消退表现，贴合正念“不评价”原则。
- **思维参考与视觉边界**：A07 (*Ephémère*)、B08 (*Breathing with the Forest*)、A08 (*DEEP*) **仅作为交互机制与概念思维参考，不作为视觉美术风格参考**。动手写 Three.js 场景代码前，必须先单独对齐视觉美术风格，禁止直接输出粗糙的暗场占位几何体。
- **学术严谨性**：调研案例仅用于设计机制与视觉参考，不得将其表述为身体所有权、自然联结或疗愈效果的实验证明。

## 2. 技术路线与阶段边界

- **当前阶段（轻量 Web Demo）**：
  - 技术栈固定为 **HTML + Three.js（ES Modules / GLSL Shader）+ MediaPipe Selfie Segmentation**。
  - **运行时零 AI 依赖**：Demo 运行时不接大模型，只消费本地摄像头流与实时生理输入。
  - **输入层解耦**：所有生理信号必须封装在独立 `BioInput` 模块中，对外统一输出 `{ bpm, breathPhase, breathStability, connected }`。
  - **当前硬件适配优先级**：
    1. 模拟滑块 + 麦克风呼吸包络（零硬件即可演示与调视觉）。
    2. **Apple Watch + HeartCast -> Chrome Web Bluetooth（BLE Heart Rate Service `0x180D`）**（首选离线方案）。
    3. **HypeRate WebSocket API**（跨浏览器备选方案）。
    4. 忽略 Oura Ring 等非实时云端同步指环。
- **未来阶段（Pico Space Pro 正式 VR）**：
  - 用户已购入 **Pico Space Pro** 设备，后续正式版将直接面向该头显开发与测试。
  - 网页 Demo 的职责是快速验证视觉语言、第三人称尺度与生理反馈节奏，不要在 Web 端过度工程化成完整游戏。
  - 正式版将迁移至 Pico Space Pro 并接入更专业的实时心率/呼吸传感器，Web 端的 Shader 思路、状态机与参数映射规则应保持清晰可迁移。

## 3. 目录维护规范

- `pre-demo-research/` 为前期调研归档，**不要破坏其中的数据核验记录与构建链路**。
  - 若需修改画廊，编辑 `pre-demo-research/gallery-site/src/index.html` 后，在 `pre-demo-research/gallery-site/` 下运行 `node build.mjs` 与 `node test-final.mjs`，`build.mjs` 会同步更新 `dist/index.html` 和 `../感知画廊.html`。
- Three.js 网页原型与硬件测试页统一放在 `demo/` 目录下（具体开发约定见 [demo/AGENTS.md](demo/AGENTS.md)），与 `pre-demo-research/` 保持隔离。
- 不要保留旧迭代的重复 HTML 副本或废弃草稿；如需对外发布到云端或外部仓库，必须先获得用户明确授权。
