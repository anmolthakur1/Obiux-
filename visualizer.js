/**
 * OBIUX Visualizer Module
 * Real-time audio visualizations using Web Audio API AnalyserNode
 */

const ObiuxVisualizer = (() => {
  let analyser = null;
  let canvas = null;
  let ctx = null;
  let animFrame = null;
  let dataArray = null;
  let bufferLength = 0;
  let mode = 'bars'; // 'bars' | 'wave' | 'circular'
  let isActive = false;
  let accentColor = '#C9A84C';

  /* ─── Setup ──────────────────────────────────────── */
  const setup = (audioCtx, sourceNode, gainNode) => {
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.82;
    bufferLength = analyser.frequencyBinCount;
    dataArray = new Uint8Array(bufferLength);

    // Insert analyser after gain: gainNode → analyser → destination
    gainNode.connect(analyser);
    analyser.connect(audioCtx.destination);
  };

  const setCanvas = (canvasEl) => {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
  };

  const resize = () => {
    if (!canvas) return;
    canvas.width = canvas.offsetWidth * window.devicePixelRatio;
    canvas.height = canvas.offsetHeight * window.devicePixelRatio;
  };

  /* ─── Color from CSS var ─────────────────────────── */
  const updateColor = () => {
    accentColor = getComputedStyle(document.documentElement)
      .getPropertyValue('--accent').trim() || '#C9A84C';
  };

  /* ─── Drawing ─────────────────────────────────────── */
  const drawBars = () => {
    if (!analyser || !ctx) return;
    analyser.getByteFrequencyData(dataArray);

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const barCount = Math.min(bufferLength, 48);
    const barW = (W / barCount) * 0.6;
    const gap = (W / barCount) * 0.4;
    let x = gap / 2;

    for (let i = 0; i < barCount; i++) {
      const val = dataArray[i] / 255;
      const barH = val * H * 0.92;

      // Gradient per bar
      const grad = ctx.createLinearGradient(0, H - barH, 0, H);
      grad.addColorStop(0, accentColor + 'FF');
      grad.addColorStop(1, accentColor + '33');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, H - barH, barW, barH, [2, 2, 0, 0]);
      ctx.fill();

      x += barW + gap;
    }
  };

  const drawWave = () => {
    if (!analyser || !ctx) return;
    analyser.getByteTimeDomainData(dataArray);

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    ctx.lineWidth = 2;
    ctx.strokeStyle = accentColor;
    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 6;
    ctx.beginPath();

    const sliceW = W / bufferLength;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * H) / 2;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      x += sliceW;
    }

    ctx.lineTo(W, H / 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  };

  const drawCircular = () => {
    if (!analyser || !ctx) return;
    analyser.getByteFrequencyData(dataArray);

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const cx = W / 2;
    const cy = H / 2;
    const radius = Math.min(W, H) * 0.28;
    const bars = Math.min(bufferLength, 64);
    const angleStep = (Math.PI * 2) / bars;

    for (let i = 0; i < bars; i++) {
      const val = dataArray[i] / 255;
      const barLen = val * radius * 0.8;
      const angle = i * angleStep - Math.PI / 2;

      const x1 = cx + Math.cos(angle) * radius;
      const y1 = cy + Math.sin(angle) * radius;
      const x2 = cx + Math.cos(angle) * (radius + barLen);
      const y2 = cy + Math.sin(angle) * (radius + barLen);

      ctx.strokeStyle = accentColor + Math.floor(100 + val * 155).toString(16);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Center circle
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = accentColor + '44';
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  const drawIdle = () => {
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Draw flat line
    ctx.strokeStyle = accentColor + '33';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, H / 2);
    ctx.lineTo(W, H / 2);
    ctx.stroke();
  };

  /* ─── Animation loop ─────────────────────────────── */
  const draw = () => {
    if (!isActive) { drawIdle(); return; }
    animFrame = requestAnimationFrame(draw);
    updateColor();

    switch (mode) {
      case 'bars':     drawBars();     break;
      case 'wave':     drawWave();     break;
      case 'circular': drawCircular(); break;
    }
  };

  const start = () => {
    if (!analyser) return;
    isActive = true;
    if (!animFrame) draw();
  };

  const stop = () => {
    isActive = false;
    if (animFrame) { cancelAnimationFrame(animFrame); animFrame = null; }
    drawIdle();
  };

  const setMode = (m) => { mode = m; };

  return { setup, setCanvas, start, stop, setMode, get mode() { return mode; } };
})();
