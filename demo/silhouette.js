// Real-time webcam silhouette extractor with graceful procedural fallback.
// Uses MediaPipe ImageSegmenter (Selfie Segmenter) when camera is enabled;
// falls back to a calm meditative procedural silhouette before camera starts.

export class SilhouetteSource {
  constructor({ size = 256, onStatus } = {}) {
    this.size = size;
    this.onStatus = onStatus || (() => {});

    this.canvas = document.createElement('canvas');
    this.canvas.width = size;
    this.canvas.height = size;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });

    this.tempCanvas = document.createElement('canvas');
    this.tempCanvas.width = size;
    this.tempCanvas.height = size;
    this.tempCtx = this.tempCanvas.getContext('2d', { willReadFrequently: true });

    this.video = document.createElement('video');
    this.video.playsInline = true;
    this.video.muted = true;

    this.stream = null;
    this.segmenter = null;
    this.mode = 'procedural'; // 'procedural' | 'webcam-mediapipe' | 'webcam-luma'
    this.lastVideoTime = -1;
    this.prevAlpha = new Float32Array(size * size);
    this.imageData = this.ctx.createImageData(size, size);
  }

  get isCameraActive() {
    return this.mode !== 'procedural';
  }

  async enableCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      this.onStatus('当前浏览器不支持摄像头访问，继续使用示意轮廓。', 'warn');
      return false;
    }
    this.onStatus('正在请求摄像头权限...', 'muted');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
        audio: false
      });
      this.video.srcObject = this.stream;
      await this.video.play();
    } catch (err) {
      this.onStatus(`无法开启摄像头：${err?.message || err}`, 'warn');
      return false;
    }

    // Attempt to load MediaPipe Selfie Segmenter for clean background removal
    this.onStatus('摄像头已开启，正在加载实时人像轮廓分割...', 'muted');
    try {
      if (!this.segmenter) {
        const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/+esm');
        const fileset = await vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        );
        this.segmenter = await vision.ImageSegmenter.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite',
            delegate: 'GPU'
          },
          runningMode: 'VIDEO',
          outputCategoryMask: false,
          outputConfidenceMasks: true
        });
      }
      this.mode = 'webcam-mediapipe';
      this.onStatus('已启用摄像头实时人像轮廓（MediaPipe 分割）。', 'ok');
      return true;
    } catch (err) {
      // Offline or CDN fallback: soft centered luma silhouette
      this.mode = 'webcam-luma';
      this.onStatus('实时分割模型加载失败，已降级为摄像头明暗剪影模式。', 'warn');
      return true;
    }
  }

  disableCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
      this.stream = null;
    }
    this.video.srcObject = null;
    this.mode = 'procedural';
    this.prevAlpha.fill(0);
    this.onStatus('已切回示意虚影轮廓。', 'muted');
  }

  update(timeSec, breathPhase) {
    if (this.mode === 'webcam-mediapipe' && this.segmenter && this.video.readyState >= 2) {
      this._updateMediaPipe();
    } else if (this.mode === 'webcam-luma' && this.video.readyState >= 2) {
      this._updateLumaFallback();
    } else {
      this._drawProcedural(timeSec, breathPhase);
    }
  }

  _updateMediaPipe() {
    if (this.video.currentTime === this.lastVideoTime) return;
    this.lastVideoTime = this.video.currentTime;

    const s = this.size;
    // Mirror horizontally for natural third-person self-recognition
    this.tempCtx.save();
    this.tempCtx.scale(-1, 1);
    this.tempCtx.drawImage(this.video, -s, 0, s, s);
    this.tempCtx.restore();

    const result = this.segmenter.segmentForVideo(this.tempCanvas, performance.now());
    const mask = result?.confidenceMasks?.[0];
    if (!mask) return;

    const conf = mask.getAsFloat32Array();
    const data = this.imageData.data;
    const smooth = 0.35;

    for (let i = 0; i < s * s; i++) {
      const raw = conf[i] || 0;
      const shaped = Math.max(0, Math.min(1, (raw - 0.25) / 0.55));
      const v = this.prevAlpha[i] * (1 - smooth) + shaped * smooth;
      this.prevAlpha[i] = v;
      const byte = Math.round(v * 255);
      const idx = i * 4;
      data[idx] = byte;
      data[idx + 1] = byte;
      data[idx + 2] = byte;
      data[idx + 3] = 255;
    }
    mask.close();
    this.ctx.putImageData(this.imageData, 0, 0);
  }

  _updateLumaFallback() {
    const s = this.size;
    this.tempCtx.save();
    this.tempCtx.scale(-1, 1);
    this.tempCtx.drawImage(this.video, -s, 0, s, s);
    this.tempCtx.restore();

    const src = this.tempCtx.getImageData(0, 0, s, s).data;
    const dst = this.imageData.data;
    const cx = s * 0.5;
    const cy = s * 0.58;
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const i = y * s + x;
        const idx = i * 4;
        const luma = (0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2]) / 255;
        const dx = (x - cx) / (s * 0.36);
        const dy = (y - cy) / (s * 0.44);
        const radial = Math.max(0, 1 - (dx * dx + dy * dy));
        const val = Math.max(0, Math.min(1, (1 - luma * 0.65) * Math.pow(radial, 0.7)));
        const byte = Math.round(val * 255);
        dst[idx] = byte;
        dst[idx + 1] = byte;
        dst[idx + 2] = byte;
        dst[idx + 3] = 255;
      }
    }
    this.ctx.putImageData(this.imageData, 0, 0);
  }

  _drawProcedural(t, breathPhase) {
    const s = this.size;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, s, s);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, s, s);

    const swayX = Math.sin(t * 0.55) * 2.5;
    const liftY = breathPhase * 3.2;
    const chestExpand = breathPhase * 3.8;

    ctx.save();
    ctx.translate(s * 0.5 + swayX, s * 0.5);
    ctx.filter = 'blur(5px)';
    ctx.fillStyle = '#fff';

    // Head (with subtle VR visor contour cue)
    ctx.beginPath();
    ctx.ellipse(0, -68 - liftY * 0.4, 24, 29, 0, 0, Math.PI * 2);
    ctx.fill();

    // Neck
    ctx.beginPath();
    ctx.roundRect(-10, -44 - liftY * 0.3, 20, 22, 8);
    ctx.fill();

    // Shoulders & meditative seated torso
    ctx.beginPath();
    ctx.moveTo(-14, -28 - liftY * 0.3);
    ctx.bezierCurveTo(-56 - chestExpand, -22 - liftY, -68 - chestExpand, 18, -58, 72);
    ctx.bezierCurveTo(-50, 108, -82, 126, -86, 132);
    ctx.lineTo(86, 132);
    ctx.bezierCurveTo(82, 126, 50, 108, 58, 72);
    ctx.bezierCurveTo(68 + chestExpand, 18, 56 + chestExpand, -22 - liftY, 14, -28 - liftY * 0.3);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }
}
