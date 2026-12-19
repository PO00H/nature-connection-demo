# demo/AGENTS.md

**V019e 双手联调**　从仓库根目录运行 `python3 demo/启动湖畔_v019e.py`。rev6 先落膝居中检查右肩，再胸前合腕、交叉、短暂遮挡后分开。rev6 真人复测已通过，双腕交叉前后顺序仍固定。 保留 V019d，V019e 用导入映射加载 person-e.js 与 rig-e.js。运行 `node 04_测试/双手防抖_v019e.mjs`，区分模拟与真人。

**V019d 联调分支 · 2026-12-19**　仓库根目录运行 `python3 demo/启动湖畔_v019.py`。V018 保留为稳定对照。V019 使用长袖骨骼上身与固定盘腿下身，正坐、双手落膝后开启摄像头，必要时重新居中。头肩和单手跟踪首轮真人反馈良好，手指保持预设姿势。

V019 的人物资源从独立 v019d 总装用 Blender 后台执行 `demo/资产/模型/v019/export.py` 导出。成对更新 seated.bin 和 seated.json，运行 `node 04_测试/骨骼联动_v019.mjs`。全身骨骼控制留待后续版本。

本文件补充 `demo/` 目录下的具体实现规则，项目整体研究边界与设计原则请先遵循上级 [../AGENTS.md](../AGENTS.md)。

## 开发约束

- **纯前端、运行时无 AI**：本目录所有 HTML/JS 原型在浏览器本地直接运行，不调用任何大模型或后端 AI 接口。
- **先验证硬件链路，再接视觉主场景**：
  - `heartcast-test.html` 保持极简，仅用于隔离验证 BLE 心率服务（`0x180D` / `0x2A37`）的连通性与持续性，不要把复杂 3D 逻辑混入其中。
  - 正式 Three.js 原型建立在 `demo/index.html`（及模块化 JS）中，并通过独立的 `BioInput` 适配器消费心率与呼吸数据，确保未来从 HeartCast 切换到 HypeRate、自建 Xcode WebSocket 工具或专业蓝牙传感设备时无需改动渲染层。
- **浏览器安全上下文**：Web Bluetooth 与 `getUserMedia` 摄像头接口均需通过 `http://127.0.0.1` / `localhost` 或 `https://` 测试，不依赖 `file://`。

## 硬件备选切换条件

- 如果实测确认 Apple Watch + HeartCast 在落腕熄屏场景下无法稳定维持持续 BPM 输出，可将心率采集端切换为本地 Xcode 编译的极简 watchOS/iOS 转发工具（基于 `HKWorkoutSession` + 局域网 WebSocket），前端仅需在 `BioInput` 中新增一个 WebSocket 源即可接入。
