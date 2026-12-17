// Decoupled physiological input layer for Nature Connection Demo.
// Outputs normalized heart-rate (A: body recognition) and breath-reciprocity (B: nature reciprocity) state.
// Runtime requires zero AI; BLE supports HeartCast / standard 0x180D heart-rate monitors.

const HEART_RATE_SERVICE = 'heart_rate'; // 0x180D
const HEART_RATE_CHAR = 'heart_rate_measurement'; // 0x2A37

export class BioInput {
  constructor({ onStatus } = {}) {
    this.onStatus = onStatus || (() => {});
    this.device = null;
    this.characteristic = null;
    this.bleConnected = false;
    this.bleDeviceName = '';

    // Heart rate state (A)
    this.simulatedBpm = 72;
    this.rawBpm = 72;
    this.smoothBpm = 72;
    this.beatPhase = 0; // 0..1 within one cardiac cycle
    this.beatPulse = 0; // sharp systolic glow 0..1
    this.beatRing = 0;  // expanding contour wave 0..1
    this.lastBlePacketAt = 0;

    // Breath reciprocity state (B - manual/auto demo driver, ready for future breath belt)
    this.autoBreath = true;
    this.breathCycleSec = 8.0; // calm 7.5 breaths/min
    this.breathTime = 0;
    this.reciprocity = 0.72; // 0..1 harmony/stability level
    this.breathPhase = 0; // -1 (exhale) .. +1 (inhale)
    this.inhaleFlow = 0;  // 0..1 nature -> body
    this.exhaleFlow = 0;  // 0..1 body -> nature

    this._handleHRChanged = this._handleHRChanged.bind(this);
    this._handleDisconnected = this._handleDisconnected.bind(this);
  }

  setSimulatedBpm(bpm) {
    this.simulatedBpm = Math.max(45, Math.min(150, Number(bpm) || 72));
    if (!this.bleConnected) {
      this.rawBpm = this.simulatedBpm;
    }
  }

  setReciprocity(value) {
    this.reciprocity = Math.max(0, Math.min(1, Number(value)));
  }

  setAutoBreath(enabled) {
    this.autoBreath = Boolean(enabled);
  }

  setManualBreathPhase(phase) {
    // -1 = full exhale, +1 = full inhale
    this.breathPhase = Math.max(-1, Math.min(1, Number(phase)));
  }

  async connectBluetooth() {
    if (!navigator.bluetooth) {
      this.onStatus('当前浏览器不支持 Web Bluetooth，请使用 Chrome 或 Edge（localhost / https）。', 'warn');
      return false;
    }
    this.onStatus('正在搜索 HeartCast / 蓝牙心率设备...', 'muted');
    try {
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ services: [HEART_RATE_SERVICE] }]
      });
      this.device = device;
      this.bleDeviceName = device.name || '蓝牙心率设备';
      device.addEventListener('gattserverdisconnected', this._handleDisconnected);

      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(HEART_RATE_SERVICE);
      const char = await service.getCharacteristic(HEART_RATE_CHAR);
      this.characteristic = char;
      char.addEventListener('characteristicvaluechanged', this._handleHRChanged);
      await char.startNotifications();

      this.bleConnected = true;
      this.lastBlePacketAt = performance.now();
      this.onStatus(`已连接 ${this.bleDeviceName}，实时心率驱动已启动`, 'ok');
      return true;
    } catch (err) {
      if (err && err.name === 'NotFoundError') {
        this.onStatus('已取消蓝牙选择，当前继续使用模拟心率。', 'muted');
      } else {
        this.onStatus(`蓝牙连接失败：${err?.message || err}`, 'warn');
      }
      return false;
    }
  }

  disconnectBluetooth() {
    if (this.device && this.device.gatt.connected) {
      this.device.gatt.disconnect();
    } else {
      this._handleDisconnected();
    }
  }

  _handleHRChanged(event) {
    const dv = event.target.value;
    const flags = dv.getUint8(0);
    const is16Bit = (flags & 0x01) !== 0;
    const bpm = is16Bit ? dv.getUint16(1, true) : dv.getUint8(1);
    if (bpm >= 35 && bpm <= 210) {
      this.rawBpm = bpm;
      this.lastBlePacketAt = performance.now();
      const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
      this.onStatus(`已连接 ${this.bleDeviceName} · ${bpm} BPM（${time}）`, 'ok');
    }
  }

  _handleDisconnected() {
    if (this.characteristic) {
      this.characteristic.removeEventListener('characteristicvaluechanged', this._handleHRChanged);
      this.characteristic = null;
    }
    this.bleConnected = false;
    this.rawBpm = this.simulatedBpm;
    this.onStatus('蓝牙已断开，已平滑切回模拟心率演示模式。', 'warn');
  }

  update(dt) {
    const clampedDt = Math.min(dt, 0.1);

    // Smooth BPM transitions to absorb 1-5s Apple Watch/HeartCast update intervals
    const targetBpm = this.bleConnected ? this.rawBpm : this.simulatedBpm;
    this.smoothBpm += (targetBpm - this.smoothBpm) * Math.min(1, clampedDt * 2.5);

    // Advance continuous cardiac phase (0..1)
    const beatsPerSec = this.smoothBpm / 60;
    this.beatPhase = (this.beatPhase + clampedDt * beatsPerSec) % 1;

    // Systolic double-peak envelope ("lub-dub" feel, clean and readable)
    const p = this.beatPhase;
    const primary = Math.exp(-Math.pow((p - 0.10) / 0.065, 2));
    const secondary = 0.36 * Math.exp(-Math.pow((p - 0.25) / 0.075, 2));
    this.beatPulse = Math.min(1, primary + secondary);
    this.beatRing = p;

    // Breath reciprocity phase
    if (this.autoBreath) {
      // Calmer reciprocity -> slightly slower, deeper breath cycle
      const cycle = 5.5 + this.reciprocity * 4.5;
      this.breathTime += (clampedDt / cycle) * Math.PI * 2;
      this.breathPhase = Math.sin(this.breathTime);
    }

    this.inhaleFlow = Math.max(0, this.breathPhase);
    this.exhaleFlow = Math.max(0, -this.breathPhase);

    return {
      bpm: Math.round(this.smoothBpm),
      rawBpm: this.rawBpm,
      bleConnected: this.bleConnected,
      beatPhase: this.beatPhase,
      beatPulse: this.beatPulse,
      beatRing: this.beatRing,
      breathPhase: this.breathPhase,
      inhaleFlow: this.inhaleFlow,
      exhaleFlow: this.exhaleFlow,
      reciprocity: this.reciprocity
    };
  }
}
