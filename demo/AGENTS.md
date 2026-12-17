# demo/AGENTS.md

本文件补充 `demo/` 目录下的具体实现规则，项目整体研究边界与设计原则请先遵循上级 [../AGENTS.md](../AGENTS.md)。

## 开发约束

- **纯前端、运行时无 AI**：本目录所有 HTML/JS 原型在浏览器本地直接运行，不调用任何大模型或后端 AI 接口。
- **先验证硬件链路，再接视觉主场景**：
  - `heartcast-test.html` 保持极简，仅用于隔离验证 BLE 心率服务（`0x180D` / `0x2A37`）的连通性与持续性，不要把复杂 3D 逻辑混入其中。
  - 正式 Three.js 原型建立在 `demo/index.html`（及模块化 JS）中，并通过独立的 `BioInput` 适配器消费心率与呼吸数据，确保未来从 HeartCast 切换到 HypeRate、自建 Xcode WebSocket 工具或专业蓝牙传感设备时无需改动渲染层。
- **浏览器安全上下文**：Web Bluetooth 与 `getUserMedia` 摄像头接口均需通过 `http://127.0.0.1` / `localhost` 或 `https://` 测试，不依赖 `file://`。

## 硬件备选切换条件

- 如果实测确认 Apple Watch + HeartCast 在落腕熄屏场景下无法稳定维持持续 BPM 输出，可将心率采集端切换为本地 Xcode 编译的极简 watchOS/iOS 转发工具（基于 `HKWorkoutSession` + 局域网 WebSocket），前端仅需在 `BioInput` 中新增一个 WebSocket 源即可接入。
