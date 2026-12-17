# Nature Connection Web Demo

本目录存放“自然联结”课题的轻量网页版 Demo（技术栈：HTML + Three.js + 浏览器实时传感器/摄像头），用于向导师验证 **A 环节（自身剪影 + 心率波光）** 与 **B 环节（呼吸双向自然互惠）** 的视觉与交互效果。

> 上级项目总览与前期 30 案例调研归档见 [../README.md](../README.md) 与 [../pre-demo-research/感知画廊.html](../pre-demo-research/感知画廊.html)。

## 当前文件

- `index.html`：Three.js 实时感知主原型（第三人称虚影 + 摄像头实时轮廓 + HeartCast 蓝牙心率波光 + 双向自然互惠草木与水波演示层）。
- `bio-input.js`：解耦的生理信号输入模块（支持 HeartCast / BLE `0x180D` 心率、模拟心率与呼吸互惠演示状态机）。
- `silhouette.js`：摄像头实时人像轮廓分割模块（MediaPipe Selfie Segmenter，支持自动降级为示意虚影）。
- `heartcast-test.html`：阶段 0 / 硬件连通性验证页。仅包含 BPM 心率显示与单个蓝牙连接按钮，用于通过 Chrome Web Bluetooth（BLE `0x180D`）测试 Apple Watch + iPhone（HeartCast）的实时心率输入与断连情况。
- `AGENTS.md`：本目录的 Demo 开发与硬件联调约定。

## 本地运行方式

Chrome 的 Web Bluetooth 需要在安全上下文（`http://127.0.0.1`、`http://localhost` 或 `https://`）下运行，不能直接双击 `file://` 打开。在 `demo/` 目录启动本地静态服务：

```bash
python3 -m http.server 8768 --bind 127.0.0.1
```

然后在 **Chrome** 或 **Edge** 中访问：
- 主原型：`http://127.0.0.1:8768/index.html`
- 蓝牙心率测试页：`http://127.0.0.1:8768/heartcast-test.html`

## 迭代计划

1. **当前（硬件验证）**：用 `heartcast-test.html` 验证 Apple Watch + HeartCast 持续输出 BPM 的稳定性；若手表落腕黑屏仍无法稳定维持连接，则评估切换至 Xcode 自建极简心率转发工具（`HKWorkoutSession` + 局域网 WebSocket）。
2. **下一步（Three.js 主原型）**：创建 `index.html`，接入摄像头实时人像剪影、心率边缘波光 Shader 与呼吸双向自然互惠场景，并保持 `BioInput` 输入层解耦。
