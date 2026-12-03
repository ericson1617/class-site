/* 晴天背景（跟個人網站「晴朗好天氣」同一套）：漸層天空、太陽光芒、飄動的白雲、緩慢飄落的數學符號 */
(function () {
  const cv = document.getElementById("sky"); if (!cv) return;
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const STOPS = ["#5AAEF2", "#A4D6FA", "#E6F5FF"];
  const MATH = ["π", "∑", "√", "∞", "Δ", "θ", "x²", "÷", "×", "+", "=", "%", "½", "△", "○", "α", "β", "A", "B", "C", "あ", "♪", "★"];
  let W = 0, H = 0, grad, clouds = [], maths = [];
  function newMath(y) {
    const t = MATH[Math.floor(Math.random() * MATH.length)];
    return { t, x: Math.random() * W, y, size: 14 + Math.random() * 16, a: .12 + Math.random() * .18, v: .15 + Math.random() * .3, sw: Math.random() * 6.28, sa: 8 + Math.random() * 16, r: (Math.random() - .5) * .6, vr: (Math.random() - .5) * .004 };
  }
  function setup() {
    grad = ctx.createLinearGradient(0, 0, 0, H);
    STOPS.forEach((c, i) => grad.addColorStop(i / (STOPS.length - 1), c));
    clouds = Array.from({ length: 6 }, (_, i) => ({ x: Math.random() * W * 1.3 - W * .15, y: H * (.08 + Math.random() * .67),
      w: (120 + Math.random() * 160) * Math.min(1.3, Math.max(.6, W / 1200)), v: (.08 + Math.random() * .18) * (i % 2 ? 1 : .7) }));
    maths = Array.from({ length: Math.round(Math.max(12, Math.min(30, W * H / 45000))) }, () => newMath(Math.random() * H));
  }
  function resize() {
    const r = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; cv.width = W * r; cv.height = H * r; ctx.setTransform(r, 0, 0, r, 0, 0); setup(); if (reduce) paint(0);
  }
  function glow(x, y, rad, col) { const g = ctx.createRadialGradient(x, y, 0, x, y, rad); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  function cloud(c) {
    ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.beginPath();
    const w = c.w, h = w * .32;
    ctx.ellipse(c.x, c.y, w * .5, h * .45, 0, 0, 6.283); ctx.ellipse(c.x - w * .22, c.y - h * .2, w * .24, h * .5, 0, 0, 6.283);
    ctx.ellipse(c.x + w * .08, c.y - h * .42, w * .26, h * .62, 0, 0, 6.283); ctx.ellipse(c.x + w * .3, c.y - h * .12, w * .2, h * .45, 0, 0, 6.283);
    ctx.fill();
  }
  function paint(t) {
    ctx.globalAlpha = 1; ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    const k = Math.max(.6, Math.min(1, W / 1100)), r = 50 * k, x = W * .93, y = H * (W < 760 ? .2 : .3), pulse = reduce ? 1 : 1 + .04 * Math.sin(t / 900);
    glow(x, y, r * 5 * pulse, "rgba(255,240,170,.6)");
    if (!reduce) { ctx.save(); ctx.translate(x, y); ctx.rotate(t / 9000); ctx.fillStyle = "rgba(255,250,210,.18)"; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 3.2, -10); ctx.lineTo(r * 3.2, 10); ctx.fill(); } ctx.restore(); }
    ctx.fillStyle = "#FFF6C8"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    for (const c of clouds) { if (!reduce) { c.x += c.v; if (c.x - c.w > W) c.x = -c.w; } cloud(c); }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const m of maths) {
      if (!reduce) { m.y += m.v; m.sw += .01; m.r += m.vr; if (m.y > H + 40) Object.assign(m, newMath(-40)); }
      ctx.save(); ctx.translate(m.x + Math.sin(m.sw) * m.sa, m.y); ctx.rotate(m.r); ctx.globalAlpha = m.a; ctx.fillStyle = "rgb(30,80,150)";
      ctx.font = `700 ${m.size}px "Times New Roman", serif`; ctx.fillText(m.t, 0, 0); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function loop(t) { paint(t); requestAnimationFrame(loop); }
  resize(); addEventListener("resize", resize);
  if (!reduce) requestAnimationFrame(loop);
})();
