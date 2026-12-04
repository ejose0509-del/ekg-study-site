// Draws real EKG signals on standard paper: 25 mm/s, 10 mm/mV, 1 mm and 5 mm squares.
export function decode(b64) {
  const bin = atob(b64); const n = bin.length >> 1; const out = new Float32Array(n);
  for (let i = 0; i < n; i++) { let v = bin.charCodeAt(2 * i) | (bin.charCodeAt(2 * i + 1) << 8); if (v & 0x8000) v -= 0x10000; out[i] = v / 1000; }
  return out;
}

const COLORS = { paper: '#fdf7f5', minor: '#f5d3cf', major: '#eba69f', ink: '#1d2742' };

// Draw the grid for a width in seconds and height in mV, at px per mm.
export function drawGrid(g, wMm, hMm, pxPerMm) {
  g.fillStyle = COLORS.paper; g.fillRect(0, 0, wMm * pxPerMm, hMm * pxPerMm);
  for (let i = 0; i <= wMm; i++) { g.strokeStyle = i % 5 ? COLORS.minor : COLORS.major; g.lineWidth = i % 5 ? 1 : 1.4; const x = Math.round(i * pxPerMm) + 0.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hMm * pxPerMm); g.stroke(); }
  for (let j = 0; j <= hMm; j++) { g.strokeStyle = j % 5 ? COLORS.minor : COLORS.major; g.lineWidth = j % 5 ? 1 : 1.4; const y = Math.round(j * pxPerMm) + 0.5; g.beginPath(); g.moveTo(0, y); g.lineTo(wMm * pxPerMm, y); g.stroke(); }
}

export function drawTrace(g, sig, fs, x0Mm, yMidMm, pxPerMm, { from = 0, to = sig.length, lw = 1.6, color = COLORS.ink } = {}) {
  g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = 'round'; g.beginPath();
  for (let i = from; i < to; i++) {
    const x = (x0Mm + ((i - from) / fs) * 25) * pxPerMm; const y = (yMidMm - sig[i] * 10) * pxPerMm;
    if (i === from) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
}

// Calibration pulse (1 mV, 0.2 s): the square mark at the start of a real tracing.
export function drawCal(g, x0Mm, yMidMm, pxPerMm) {
  g.strokeStyle = COLORS.ink; g.lineWidth = 1.6; g.beginPath();
  const p = (x, y) => [x * pxPerMm, y * pxPerMm];
  g.moveTo(...p(x0Mm, yMidMm)); g.lineTo(...p(x0Mm + 1, yMidMm)); g.lineTo(...p(x0Mm + 1, yMidMm - 10)); g.lineTo(...p(x0Mm + 6, yMidMm - 10)); g.lineTo(...p(x0Mm + 6, yMidMm)); g.lineTo(...p(x0Mm + 7, yMidMm));
  g.stroke();
}

// A rhythm strip in a canvas with optional calipers (drag to measure time and rate).
export function stripCanvas(canvas, sig, fs, { seconds = 6, calipers = true, heightMm = 40, beats = null } = {}) {
  const wMm = 8 + seconds * 25; const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let pxPerMm = 1; let cal = null;
  // vertical fit: keep 10 mm/mV, grow the paper if the signal is tall
  let lo = 0, hi = 0; for (const v of sig) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const hM = Math.max(heightMm, Math.ceil(((hi - lo) * 10 + 10) / 5) * 5);
  const mid = 5 + hi * 10 + Math.max(0, (hM - ((hi - lo) * 10 + 10)) / 2);
  function draw() {
    const cssW = canvas.clientWidth || 900; pxPerMm = cssW / wMm;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(hM * pxPerMm * dpr); canvas.style.height = hM * pxPerMm + 'px';
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawGrid(g, wMm, hM, pxPerMm); drawCal(g, 0.5, mid, pxPerMm); drawTrace(g, sig, fs, 8, mid, pxPerMm);
    if (beats) { g.fillStyle = '#c4262e'; g.font = `700 ${Math.max(10, 3 * pxPerMm)}px Atkinson Hyperlegible Next, sans-serif`; for (const [t, s] of beats) g.fillText(s, (8 + t * 25) * pxPerMm - 3, 4 * pxPerMm); }
    if (cal) {
      const [a, b] = cal; const xa = a * pxPerMm, xb = b * pxPerMm;
      g.strokeStyle = '#2459b0'; g.lineWidth = 2; g.setLineDash([6, 4]);
      for (const x of [xa, xb]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, hM * pxPerMm); g.stroke(); }
      g.setLineDash([]); const sec = Math.abs(b - a) / 25;
      const label = `${sec.toFixed(2)} s · ${Math.abs(b - a).toFixed(0)} small boxes${sec > 0.25 ? ` · ${Math.round(60 / sec)} bpm if R to R` : ''}`;
      g.font = `700 ${Math.max(12, 3.2 * pxPerMm)}px Atkinson Hyperlegible Next, sans-serif`; const w = g.measureText(label).width + 16;
      const x = Math.min(Math.max(Math.min(xa, xb), 4), cssW - w - 4); g.fillStyle = '#2459b0'; g.fillRect(x, hM * pxPerMm - 30, w, 24); g.fillStyle = '#fff'; g.fillText(label, x + 8, hM * pxPerMm - 13);
    }
  }
  if (calipers) {
    let dragging = false;
    const mm = (e) => { const r = canvas.getBoundingClientRect(); return (e.clientX - r.left) / pxPerMm; };
    canvas.addEventListener('pointerdown', (e) => { dragging = true; canvas.setPointerCapture(e.pointerId); const m = mm(e); cal = [m, m]; draw(); });
    canvas.addEventListener('pointermove', (e) => { if (!dragging) return; cal[1] = mm(e); draw(); });
    canvas.addEventListener('pointerup', () => { dragging = false; if (cal && Math.abs(cal[1] - cal[0]) < 0.5) cal = null; draw(); });
  }
  const ro = new ResizeObserver(draw); ro.observe(canvas); draw();
  return { redraw: draw, clear: () => { cal = null; draw(); }, destroy: () => ro.disconnect() };
}

// 12-lead in the standard 3x4 layout plus a lead II rhythm strip.
export function twelveCanvas(canvas, leads, fs) {
  const L = Object.fromEntries(Object.entries(leads).map(([k, v]) => [k.toUpperCase(), decode(v)]));
  const layout = [['I', 'AVR', 'V1', 'V4'], ['II', 'AVL', 'V2', 'V5'], ['III', 'AVF', 'V3', 'V6']];
  const wMm = 8 + 250, rowMm = 30, hMm = rowMm * 4 + 5; const dpr = Math.min(window.devicePixelRatio || 1, 2);
  function draw() {
    const cssW = canvas.clientWidth || 1000; const px = cssW / wMm;
    canvas.width = Math.round(cssW * dpr); canvas.height = Math.round(hMm * px * dpr); canvas.style.height = hMm * px + 'px';
    const g = canvas.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); drawGrid(g, wMm, hMm, px);
    g.font = `700 ${Math.max(11, 3.4 * px)}px Atkinson Hyperlegible Next, sans-serif`; g.fillStyle = '#1d2742';
    layout.forEach((row, r) => {
      const mid = 18 + r * rowMm; drawCal(g, 0.5, mid, px);
      row.forEach((name, c) => {
        const from = Math.round(c * 2.5 * fs), to = Math.round((c + 1) * 2.5 * fs);
        drawTrace(g, L[name], fs, 8 + c * 62.5, mid, px, { from, to, lw: 1.3 });
        g.fillText(name.replace('AV', 'aV'), (9 + c * 62.5) * px, (mid - 11) * px);
        if (c) { g.strokeStyle = '#1d2742'; g.lineWidth = 1.2; g.beginPath(); g.moveTo((8 + c * 62.5) * px, (mid - 4) * px); g.lineTo((8 + c * 62.5) * px, (mid + 4) * px); g.stroke(); }
      });
    });
    const mid = 18 + 3 * rowMm; drawCal(g, 0.5, mid, px); drawTrace(g, L.II, fs, 8, mid, px, { lw: 1.3 }); g.fillText('II', 9 * px, (mid - 11) * px);
  }
  const ro = new ResizeObserver(draw); ro.observe(canvas); draw();
  return { destroy: () => ro.disconnect() };
}
