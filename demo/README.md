# Nature Connection Web Demo

本目录存放“自然联结”课题的轻量网页版 Demo（技术栈：HTML + Three.js + 浏览器实时传感器/摄像头），用于向导师验证 **A 环节（自身剪影 + 心率波光）** 与 **B 环节（呼吸双向自然互惠）** 的视觉与交互效果。

> 上级项目总览与前期 30 案例调研归档见 [../README.md](../README.md) 与 本地归档（本仓库未附）。

## 最新入口

在仓库根目录运行 `python demo/启动湖畔_v018.py`。点击“演示一轮”即可模拟一次呼气与吸气。连续模拟、手动呼吸和 HeartCast 心率可独立使用。保留整个 demo 目录，详见[主说明](../README.md)。

## 当前文件

- `index.html`：Three.js 实时感知主原型（第三人称虚影 + 摄像头实时轮廓 + HeartCast 蓝牙心率波光 + 双向自然互惠草木与水波演示层）。
- `bio-input.js`：解耦的生理信号输入模块（支持 HeartCast / BLE `0x180D` 心率、模拟心率与呼吸互惠演示状态机）。
- `silhouette.js`：摄像头实时人像轮廓分割模块（MediaPipe Selfie Segmenter，支持自动降级为示意虚影）。
- `heartcast-test.html`：阶段 0 / 硬件连通性验证页。包含 BPM、连接按钮、逐秒曲线和新包统计，用于通过 Chrome Web Bluetooth（BLE `0x180D`）测试 Apple Watch + iPhone（HeartCast）的实时心率输入与断连情况。
- `AGENTS.md`：本目录的 Demo 开发与硬件联调约定。

## 本地运行方式

Chrome 的 Web Bluetooth 需要在安全上下文（`http://127.0.0.1`、`http://localhost` 或 `https://`）下运行，不能直接双击 `file://` 打开。在 `demo/` 目录启动本地静态服务：

```bash
python3 -m http.server 8768 --bind 127.0.0.1
```

然后在 **Chrome** 或 **Edge** 中访问：
- 主原型：`http://127.0.0.1:8768/index.html`
- 蓝牙心率测试页：`http://127.0.0.1:8768/heartcast-test.html`

## 下一轮迭代

保留 index.html 和 heartcast-test.html 作为输入对照。主页面已实现摄像头轮廓与按 BPM 推算的波光，呼吸来自自动周期或手动滑块。先测落腕熄屏后的新包间隔，再决定是否替换心率传输方式。

写实场景将从 Blender 导出到本目录的资产文件夹。先完成盘腿下半身模型与实时上半身剪影的腰部对齐，再验证一块岸石、一簇草和一根带芽枝的吸收与回馈，再扩展整片湖岸。详见[制作计划](../01_设计/交互设计与制作计划.md)和[建模规范](../01_设计/建模规范.md)。
