/* 背景（跟個人網站同一套）：06:00–20:00 晴天（柔和太陽、白雲），20:00 以後到清晨是夜晚（星星、月亮）。都有緩慢飄落的數學符號 */
(function () {
  const cv = document.getElementById("sky"); if (!cv) return;
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SKY = { day: ["#5AAEF2", "#A4D6FA", "#E6F5FF"], night: ["#0B1026", "#141B4A", "#1D2660"] };
  let mode = "", STOPS = SKY.day, stars = [];
  const q = new URLSearchParams(location.search).get("sky");
  function modeNow() { if (q === "night" || q === "day") return q; const h = new Date(Date.now() + 8 * 36e5).getUTCHours(); return h >= 20 || h < 6 ? "night" : "day"; }
  const MATH = ["π", "∑", "√", "∞", "Δ", "θ", "x²", "÷", "×", "+", "=", "%", "½", "△", "○", "α", "β", "A", "B", "C", "あ", "♪", "★"];
  let W = 0, H = 0, grad, clouds = [], maths = [];
  function newMath(y) {
    const t = MATH[Math.floor(Math.random() * MATH.length)];
    return { t, x: Math.random() * W, y, size: 14 + Math.random() * 16, a: .12 + Math.random() * .18, v: .15 + Math.random() * .3, sw: Math.random() * 6.28, sa: 8 + Math.random() * 16, r: (Math.random() - .5) * .6, vr: (Math.random() - .5) * .004 };
  }
  function setup() {
    STOPS = SKY[mode];
    stars = mode === "night" ? Array.from({ length: Math.round(W * H / 5000) }, () => ({ x: Math.random() * W, y: Math.random() * H * .85, s: Math.random() * 1.3 + .3, p: Math.random() * 6.28, k: Math.random() * .8 + .4, c: Math.random() < .12 ? "#F6BE3A" : "#FFFFFF" })) : [];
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
    const k = Math.max(.6, Math.min(1, W / 1100)), x = W * .93, y = H * (W < 760 ? .12 : .2);
    if (mode === "night") {
      for (const st of stars) { ctx.globalAlpha = reduce ? .7 : .3 + .6 * Math.abs(Math.sin(t / 1000 * st.k + st.p)); ctx.fillStyle = st.c; ctx.beginPath(); ctx.arc(st.x, st.y, st.s, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1;
      const r = 34 * k; glow(x, y, r * 5, "rgba(242,226,168,.14)");
      ctx.fillStyle = "#F5EBC4"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      ctx.fillStyle = STOPS[0]; ctx.beginPath(); ctx.arc(x + r * .45, y - r * .25, r * .9, 0, 6.283); ctx.fill();
    } else {
      /* 太陽調柔和：小一點、光暈與光芒都淡 */
      const r = 34 * k, pulse = reduce ? 1 : 1 + .03 * Math.sin(t / 900);
      glow(x, y, r * 3.2 * pulse, "rgba(255,236,170,.28)");
      if (!reduce) { ctx.save(); ctx.translate(x, y); ctx.rotate(t / 12000); ctx.fillStyle = "rgba(255,250,215,.08)"; for (let i = 0; i < 12; i++) { ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 2.4, -7); ctx.lineTo(r * 2.4, 7); ctx.fill(); } ctx.restore(); }
      ctx.fillStyle = "rgba(255,238,176,.85)"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
      for (const c of clouds) { if (!reduce) { c.x += c.v; if (c.x - c.w > W) c.x = -c.w; } cloud(c); }
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const m of maths) {
      if (!reduce) { m.y += m.v; m.sw += .01; m.r += m.vr; if (m.y > H + 40) Object.assign(m, newMath(-40)); }
      ctx.save(); ctx.translate(m.x + Math.sin(m.sw) * m.sa, m.y); ctx.rotate(m.r); ctx.globalAlpha = m.a; ctx.fillStyle = mode === "night" ? "rgb(200,210,240)" : "rgb(30,80,150)";
      ctx.font = `700 ${m.size}px "Times New Roman", serif`; ctx.fillText(m.t, 0, 0); ctx.restore();
    }
    ctx.globalAlpha = 1;
  }
  function loop(t) { paint(t); requestAnimationFrame(loop); }
  function applyMode() {
    const m = modeNow(); if (m === mode) return; mode = m;
    document.documentElement.classList.toggle("night", m === "night");
    document.documentElement.style.background = SKY[m][2];
    if (W) { setup(); if (reduce) paint(0); }
  }
  applyMode(); resize(); addEventListener("resize", resize); setInterval(applyMode, 60000);
  if (!reduce) requestAnimationFrame(loop);
})();
