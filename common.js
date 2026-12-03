/* 班級網站共用：班級、連線、示範模式、座號工具、瀏覽次數 */
(function () {
  const CFG = window.CLASS_CONFIG || { classes: {} };
  const TT = window.TIMETABLE || { classes: {}, periods: [] };
  const qs = new URLSearchParams(location.search);
  const DEMO = qs.has("demo");

  function store(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v);
    } catch (e) { return null; }
  }
  function sstore(k, v) {
    try {
      if (v === undefined) return sessionStorage.getItem(k);
      if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v);
    } catch (e) { return null; }
  }

  /* ---------- 班級 ---------- */
  const rawCls = (qs.get("c") || "").trim();
  const CLS = /^\d{3}$/.test(rawCls) && (TT.classes[rawCls] || CFG.classes[rawCls]) ? rawCls : "";
  function classInfo(code) {
    const t = TT.classes[code] || {}, c = CFG.classes[code] || {};
    return { code, name: t.name || code + " 班", tutor: c.teacher || t.tutor || "", avatar: c.avatar || "", banner: c.banner || "", grid: t.grid || null, enabled: !!(c.api || c.teacher || DEMO) };
  }

  /* 資料庫網址：網址上的 ?api= → 這台電腦在後台設定過的 → config.js */
  const API_KEY = "cs-api-" + CLS;
  const fromUrl = (qs.get("api") || "").trim();
  const okUrl = u => /^https:\/\/script\.google(usercontent)?\.com\//.test(u);
  if (CLS && fromUrl && okUrl(fromUrl)) store(API_KEY, fromUrl);
  function api() { if (DEMO) return "demo"; const c = CFG.classes[CLS] || {}; return (okUrl(fromUrl) && fromUrl) || store(API_KEY) || c.api || ""; }
  function setApi(url) { store(API_KEY, url || null); }

  /* 連到同一網站的其他頁，保留 ?c= ?demo ?api= */
  function link(page, extra) {
    const u = new URL(page, location.href);
    u.search = "";
    if (CLS) u.searchParams.set("c", CLS);
    if (DEMO) u.searchParams.set("demo", "1");
    else { const a = api(), c = CFG.classes[CLS] || {}; if (a && a !== c.api) u.searchParams.set("api", a); }
    for (const [k, v] of Object.entries(extra || {})) u.searchParams.set(k, v);
    return u.href;
  }

  /* ---------- 連線 ---------- */
  async function get() {
    const a = api();
    if (!a) throw Object.assign(new Error("這個班還沒連上資料"), { code: "no-api" });
    if (a === "demo") return Demo.public();
    const r = await fetch(a + (a.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store" });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || "讀取失敗");
    return j;
  }
  /* 寫入用 text/plain，避免 Apps Script 不支援的 CORS 預檢 */
  async function post(body, apiOverride) {
    const a = apiOverride || api();
    if (!a) throw Object.assign(new Error("這個班還沒連上資料"), { code: "no-api" });
    if (a === "demo") return Demo.post(body);
    const r = await fetch(a, { method: "POST", body: JSON.stringify(body) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || "儲存失敗");
    return j;
  }

  /* ---------- 示範模式：假資料，只存在這台電腦（密碼：導師 demo、學生 1234） ---------- */
  const Demo = (function () {
    const KEY = "cs-demo-" + (CLS || "705");
    const NAMES = ["王小明", "林小華", "陳怡君", "張家豪", "李佳穎", "黃冠宇", "吳欣妤", "劉品睿", "蔡宜庭", "楊承恩",
      "許芷晴", "鄭宇翔", "謝雨潔", "郭柏翰", "洪詩涵", "曾子軒", "邱靖雯", "廖俊傑", "賴心妍", "徐翊宸",
      "周芯語", "葉宥廷", "蘇郁婷", "莊博宇", "江沛恩", "呂秉澄", "何語彤", "羅彥廷", "高子晴", "簡宇恩"];
    function day(off) { const d = new Date(Date.now() + 8 * 3600e3 + off * 86400e3); return d.toISOString().slice(0, 10); }
    function tm(off, hm) { return day(off) + " " + hm; }
    function svgPhoto(emoji, text, c1, c2) {
      const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/><text x="200" y="150" font-size="110" text-anchor="middle" dominant-baseline="middle">${emoji}</text><text x="200" y="262" font-size="26" fill="#fff" text-anchor="middle" font-family="sans-serif" font-weight="700">${text}</text></svg>`;
      return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(s);
    }
    function fresh() {
      const students = NAMES.map((n, i) => ({ seat: i + 1, name: n, pw: "1234", note: "" }));
      const all = students.map(s => s.seat);
      const d = {
        v: 3,
        settings: { className: (TT.classes[CLS || "705"] || {}).name || "", teacher: (CFG.classes[CLS || "705"] || {}).teacher || (TT.classes[CLS] || {}).tutor || "", motto: "認真學習、快樂生活，每天進步一點點！", albumPw: "705" },
        students,
        contact: [
          { id: day(0), date: day(0), items: [{ k: "作業", t: "數學習作 p.30–32" }, { k: "作業", t: "英語 L3 單字抄寫兩遍" }, { k: "考試", t: "明天考國文第三課形音義" }, { k: "攜帶", t: "體育服、水壺" }, { k: "叮嚀", t: "天氣變冷，記得帶外套" }], updated: tm(0, "15:40") },
          { id: day(-1), date: day(-1), items: [{ k: "作業", t: "國文 第三課習作" }, { k: "作業", t: "自然 觀察紀錄單" }, { k: "叮嚀", t: "家長日回條請簽名後繳回" }], updated: tm(-1, "15:30") },
          { id: day(-2), date: day(-2), items: [{ k: "作業", t: "英語 習作 Unit 3" }, { k: "考試", t: "數學小考 2-1" }], updated: tm(-2, "15:35") }
        ],
        posts: [
          { id: "p1", time: tm(-1, "08:10"), title: "12 月班級活動：聖誕交換禮物", body: "12/24（四）班會課交換禮物，金額 100 元以內，請用不透明的袋子包好並寫上座號。", pin: true, hidden: false },
          { id: "p2", time: tm(-3, "12:30"), title: "段考範圍公告", body: "國文 L1–L5、英語 U1–U4、數學 1-1～2-3、自然 第 1～3 章、社會 第 1～4 課。\n請大家提早準備，有問題下課來問老師。", pin: false, hidden: false },
          { id: "p3", time: tm(-6, "16:00"), title: "恭喜本班拿到整潔比賽第一名 🎉", body: "謝謝每一位同學的努力！獎勵：週五班會課看電影。", pin: false, hidden: false }
        ],
        hw: [
          { id: "h1", created: tm(-6, "15:00"), title: "數學習作 p.20–24", subject: "數學", due: day(-4), target: [], checked: true, missing: [7, 15, 22], late: [3], excused: [] },
          { id: "h2", created: tm(-5, "15:00"), title: "英語 L2 單字抄寫", subject: "英語", due: day(-3), target: [], checked: true, missing: [7, 18], late: [], excused: [11] },
          { id: "h3", created: tm(-3, "15:00"), title: "國文 第二課習作", subject: "國文", due: day(-2), target: [], checked: true, missing: [7, 9, 15, 26], late: [22], excused: [] },
          { id: "h4", created: tm(-2, "15:00"), title: "自然 實驗報告", subject: "生物", due: day(-1), target: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], checked: true, missing: [4, 12], late: [], excused: [] },
          { id: "h5", created: tm(-1, "15:00"), title: "國文 第三課習作", subject: "國文", due: day(1), target: [], checked: false, missing: [], late: [], excused: [] },
          { id: "h6", created: tm(0, "15:00"), title: "數學習作 p.30–32", subject: "數學", due: day(1), target: [], checked: false, missing: [], late: [], excused: [] }
        ],
        msgs: [
          { id: "m1", time: tm(-1, "16:00"), to: [7, 15], text: "這週有好幾份作業還沒交，週五前補交給老師喔！有困難可以來找老師。" },
          { id: "m2", time: tm(-2, "12:00"), to: [], text: "週五放學後打掃大掃除，值日生請留下來幫忙 20 分鐘。" }
        ],
        polls: [
          { id: "v1", time: tm(-1, "09:00"), q: "畢業旅行想去哪裡？", options: ["六福村", "劍湖山", "九族文化村", "麗寶樂園"], multi: false, status: "open", show: "voted", deadline: day(4) },
          { id: "v2", time: tm(-4, "09:00"), q: "班服顏色", options: ["藍色", "黑色", "白色", "綠色"], multi: false, status: "closed", show: "closed", deadline: "" }
        ],
        votes: [],
        albums: [
          { id: "a1", title: "運動會", date: day(-20), desc: "大隊接力第二名！" },
          { id: "a2", title: "校外教學：科學館", date: day(-40), desc: "" }
        ],
        photos: []
      };
      for (let s = 1; s <= 30; s++) {
        if (s % 3 !== 0) d.votes.push({ poll: "v1", seat: s, choice: [s % 4 === 1 ? 2 : s % 4], time: tm(-1, "10:00") });
        d.votes.push({ poll: "v2", seat: s, choice: [s % 5 === 0 ? 1 : s % 3 === 0 ? 2 : 0], time: tm(-4, "10:00") });
      }
      const pics = [["🏃", "大隊接力", "#2563eb", "#22d3ee"], ["🏆", "頒獎", "#f59e0b", "#ef4444"], ["📣", "啦啦隊", "#db2777", "#f97316"], ["🎽", "全班合照", "#059669", "#84cc16"], ["🔬", "顯微鏡", "#7c3aed", "#06b6d4"], ["🦕", "恐龍化石", "#0f766e", "#a3e635"], ["🪐", "太空館", "#1e3a8a", "#9333ea"]];
      pics.forEach((p, i) => { const u = svgPhoto(p[0], p[1], p[2], p[3]); d.photos.push({ id: "f" + i, album: i < 4 ? "a1" : "a2", full: u, thumb: u, time: tm(-20, "12:00") }); });
      return d;
    }
    function load() { let d = null; try { d = JSON.parse(store(KEY) || "null"); } catch (e) {} if (!d || d.v !== 3) { d = fresh(); save(d); } return d; }
    function save(d) { try { store(KEY, JSON.stringify(d)); } catch (e) { throw new Error("示範模式的儲存空間滿了（照片太多），請刪掉幾張"); } }
    const today = () => day(0), now = () => tm(0, new Date(Date.now() + 8 * 3600e3).toISOString().slice(11, 16));
    const uid = () => Math.random().toString(36).slice(2, 12);
    const pollOpen = p => p.status === "open" && !(p.deadline && today() > p.deadline);
    function counts(p, vs) { const c = p.options.map(() => 0); vs.forEach(v => v.choice.forEach(i => { if (i >= 0 && i < c.length) c[i]++; })); return c; }
    function pollPublic(p, votes) {
      const mine = votes.filter(v => v.poll === p.id), open = pollOpen(p);
      const o = { id: p.id, time: p.time, q: p.q, options: p.options, multi: p.multi, open, show: p.show, deadline: p.deadline, voters: mine.length };
      if (p.show === "always" || (!open && p.show !== "teacher")) o.counts = counts(p, mine);
      return o;
    }
    function statusOf(h, seat) {
      if (h.excused.includes(seat)) return "excused"; if (h.late.includes(seat)) return "late";
      if (h.missing.includes(seat)) return "missing"; return h.checked ? "done" : "pending";
    }
    function login(d, seat, pw) {
      const st = d.students.find(x => x.seat === Number(seat));
      if (!st || String(pw || "").trim() !== st.pw) throw new Error("座號或密碼不對（示範模式密碼都是 1234）");
      return st;
    }
    function me(d, st) {
      return {
        ok: true, me: { seat: st.seat, name: st.name },
        hw: d.hw.filter(h => !h.target.length || h.target.includes(st.seat)).map(h => ({ id: h.id, title: h.title, subject: h.subject, due: h.due, status: statusOf(h, st.seat) })),
        polls: d.polls.map(p => { const o = pollPublic(p, d.votes), v = d.votes.find(x => x.poll === p.id && x.seat === st.seat); o.mine = v ? v.choice : null; if (v && p.show === "voted") o.counts = counts(p, d.votes.filter(x => x.poll === p.id)); return o; }),
        msgs: d.msgs.filter(m => !m.to.length || m.to.includes(st.seat)).sort((a, b) => b.time.localeCompare(a.time)).map(m => ({ id: m.id, time: m.time, text: m.text }))
      };
    }
    function all(d) {
      const c = JSON.parse(JSON.stringify(d));
      c.ok = true; c.photos = d.photos.map(p => ({ id: p.id, album: p.album, time: p.time }));
      c.contact.sort((a, b) => b.date.localeCompare(a.date)); c.msgs.sort((a, b) => b.time.localeCompare(a.time));
      return c;
    }
    function upsert(arr, obj, by) { const i = arr.findIndex(r => String(r[by]) === String(obj[by])); if (i >= 0) arr[i] = obj; else arr.push(obj); }
    const seats = v => seatList(Array.isArray(v) ? v.join(",") : v);
    async function pub() {
      await sleep(120);
      const d = load();
      return {
        ok: true, settings: { className: d.settings.className, teacher: d.settings.teacher, motto: d.settings.motto, albumLocked: true },
        seats: d.students.map(s => s.seat), contact: d.contact.slice().sort((a, b) => b.date.localeCompare(a.date)),
        posts: d.posts.filter(p => !p.hidden), hw: d.hw.map(h => ({ id: h.id, title: h.title, subject: h.subject, due: h.due, target: h.target, checked: h.checked })),
        polls: d.polls.map(p => pollPublic(p, d.votes)),
        albums: d.albums.map(a => ({ id: a.id, title: a.title, date: a.date, desc: a.desc, count: d.photos.filter(x => x.album === a.id).length }))
      };
    }
    async function post(b) {
      await sleep(250);
      const d = load();
      if (b.action === "student") {
        const st = login(d, b.seat, b.pw);
        if (b.op === "vote") {
          const p = d.polls.find(x => x.id === b.poll);
          if (!p || !pollOpen(p)) throw new Error("投票已經結束了");
          let ch = [...new Set((b.choice || []).map(Number))].filter(i => i >= 0 && i < p.options.length);
          if (!ch.length) throw new Error("請先選一個選項");
          if (!p.multi) ch = ch.slice(0, 1);
          d.votes = d.votes.filter(v => !(v.poll === p.id && v.seat === st.seat));
          d.votes.push({ poll: p.id, seat: st.seat, choice: ch, time: now() }); save(d);
        }
        return me(d, st);
      }
      if (b.action === "album") {
        if (b.password === "demo") {} else if (b.seat) login(d, b.seat, b.spw);
        else if (String(b.pw || "").trim() !== d.settings.albumPw) throw new Error("相簿密碼不對（示範模式是 705）");
        if (b.op === "thumbs") return { ok: true, photos: d.photos.filter(p => p.album === b.album).map(p => ({ id: p.id, thumb: p.thumb })) };
        const p = d.photos.find(x => x.id === b.id); if (!p) throw new Error("找不到這張照片");
        return { ok: true, id: p.id, img: p.full };
      }
      if (b.action !== "admin") throw new Error("不認得的動作");
      if (b.password !== "demo") { await sleep(400); throw new Error("密碼錯誤（示範模式密碼是 demo）"); }
      const it = b.item || {}, op = b.op || "all";
      if (op === "all") return all(d);
      if (op === "settings") { for (const k of ["className", "teacher", "motto", "albumPw"]) if (typeof b.settings[k] === "string") d.settings[k] = b.settings[k].trim(); }
      else if (op === "students") { const seen = {}; d.students = (b.students || []).map(x => ({ seat: Math.round(+x.seat), name: String(x.name || "").trim(), pw: String(x.pw || "").trim() || String(1000 + Math.floor(Math.random() * 9000)), note: String(x.note || "") })).filter(x => x.seat > 0 && x.seat < 100 && !seen[x.seat] && (seen[x.seat] = 1)).sort((a, b) => a.seat - b.seat); }
      else if (op === "contact.save") { if (!/^\d{4}-\d\d-\d\d$/.test(it.date || "")) throw new Error("日期格式不對"); upsert(d.contact, { id: it.id || it.date, date: it.date, items: (it.items || []).filter(x => String(x.t || "").trim()).map(x => ({ k: x.k || "其他", t: String(x.t).trim() })), updated: now() }, it.id ? "id" : "date"); }
      else if (op === "post.save") { if (!String(it.title || "").trim()) throw new Error("請寫標題"); upsert(d.posts, { id: it.id || uid(), time: it.time || now(), title: it.title.trim(), body: String(it.body || "").trim(), pin: !!it.pin, hidden: !!it.hidden }, "id"); }
      else if (op === "hw.save") { [].concat(b.items || it).forEach(x => { if (!String(x.title || "").trim()) throw new Error("請寫作業名稱"); const old = d.hw.find(h => h.id === x.id) || {}; upsert(d.hw, { id: x.id || uid(), created: old.created || now(), title: x.title.trim(), subject: x.subject || "", due: x.due || "", target: seats(x.target), checked: !!x.checked, missing: seats(x.missing), late: seats(x.late), excused: seats(x.excused) }, "id"); }); }
      else if (op === "hw.bulk") { const ss = seats(b.seats); d.hw.forEach(h => { if (!b.ids.includes(h.id)) return; h.checked = true; for (const k of ["missing", "late", "excused"]) h[k] = h[k].filter(x => !ss.includes(x)); if (b.status !== "done") h[b.status] = [...h[b.status], ...ss].sort((x, y) => x - y); }); }
      else if (op === "msg.save") { if (!String(it.text || "").trim()) throw new Error("請寫內容"); upsert(d.msgs, { id: it.id || uid(), time: it.time || now(), to: seats(it.to), text: it.text.trim() }, "id"); }
      else if (op === "poll.save") { const o = (it.options || []).map(x => String(x).trim()).filter(Boolean); if (!String(it.q || "").trim()) throw new Error("請寫投票題目"); if (o.length < 2) throw new Error("至少要兩個選項"); upsert(d.polls, { id: it.id || uid(), time: it.time || now(), q: it.q.trim(), options: o, multi: !!it.multi, status: it.status === "closed" ? "closed" : "open", show: it.show || "closed", deadline: it.deadline || "" }, "id"); }
      else if (op === "poll.reset") d.votes = d.votes.filter(v => v.poll !== b.id);
      else if (op === "album.save") { if (!String(it.title || "").trim()) throw new Error("請寫相簿名稱"); upsert(d.albums, { id: it.id || uid(), title: it.title.trim(), date: it.date || "", desc: it.desc || "" }, "id"); }
      else if (op === "photo.add") { const id = uid(); d.photos.push({ id, album: b.album, full: "data:image/jpeg;base64," + b.thumb, thumb: "data:image/jpeg;base64," + b.thumb, time: now() }); save(d); return { ok: true, id }; }
      else if (op === "photo.del") d.photos = d.photos.filter(p => !b.ids.includes(p.id));
      else if (/\.del$/.test(op)) {
        const k = op.split(".")[0], t = { post: "posts", msg: "msgs", poll: "polls", album: "albums" }[k] || k, ids = [].concat(b.ids || b.id || []);
        d[t] = d[t].filter(x => !ids.includes(x.id));
        if (t === "polls") d.votes = d.votes.filter(v => !ids.includes(v.poll));
        if (t === "albums") d.photos = d.photos.filter(p => !ids.includes(p.album));
      } else throw new Error("不認得的動作");
      save(d); return all(d);
    }
    return { public: pub, post, reset() { store(KEY, null); } };
  })();

  /* ---------- 座號 ---------- */
  /* "1-5, 8 12" → [1,2,3,4,5,8,12] */
  function seatList(text) {
    const out = new Set();
    String(text || "").replace(/[～~－—–]/g, "-").split(/[^0-9-]+/).forEach(part => {
      const m = part.match(/^(\d+)-(\d+)$/);
      if (m) { let a = +m[1], b = +m[2]; if (a > b) [a, b] = [b, a]; for (let i = a; i <= b && i < 100; i++) out.add(i); }
      else if (/^\d+$/.test(part)) out.add(+part);
    });
    return [...out].filter(x => x > 0 && x < 100).sort((a, b) => a - b);
  }
  /* [1,2,3,5,7,8,9] → "1–3、5、7–9" */
  function seatText(arr) {
    const a = [...new Set(arr)].sort((x, y) => x - y), out = [];
    for (let i = 0; i < a.length; i++) { let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; out.push(j - i >= 2 ? a[i] + "–" + a[j] : (j > i ? a[i] + "、" + a[j] : String(a[i]))); i = j; }
    return out.join("、");
  }

  /* ---------- 日期（台灣時間） ---------- */
  function today(off) { return new Date(Date.now() + 8 * 3600e3 + (off || 0) * 86400e3).toISOString().slice(0, 10); }
  const WEEK = "日一二三四五六";
  function dateLabel(s) {
    if (!s) return ""; const d = new Date(s + "T00:00:00Z"); if (isNaN(d)) return s;
    const t = today(), y = today(-1), tm = today(1);
    const pre = s === t ? "今天 " : s === y ? "昨天 " : s === tm ? "明天 " : "";
    return `${pre}${d.getUTCMonth() + 1}/${d.getUTCDate()}（${WEEK[d.getUTCDay()]}）`;
  }
  function weekday(s) { return new Date((s || today()) + "T00:00:00Z").getUTCDay(); }
  function nowHM() { return new Date(Date.now() + 8 * 3600e3).toISOString().slice(11, 16); }

  /* ---------- 瀏覽次數（跟賽爾號圖庫同一套免費計數，只在正式網址計數） ---------- */
  async function countViews(el) {
    if (!el || !/github\.io$/.test(location.hostname)) return;
    const NS = "ericson1617-class-site", KEY = "visits";
    const counters = [
      () => fetch(`https://abacus.jasoncameron.dev/hit/${NS}/${KEY}`).then(r => r.json()).then(d => d.value),
      () => fetch(`https://api.counterapi.dev/v1/${NS}/${KEY}/up`).then(r => r.json()).then(d => d.count),
    ];
    for (const hit of counters) {
      try { const n = await hit(); if (Number.isFinite(n)) { el.textContent = `已經有 ${n.toLocaleString()} 次瀏覽`; el.hidden = false; return; } } catch (e) {}
    }
  }

  function imgSrc(s) { return !s ? "" : /^data:/.test(s) ? s : "data:image/jpeg;base64," + s; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function linkify(s) { return esc(s).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`).replace(/\n/g, "<br>"); }
  function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }
  const KINDS = { "作業": "📘", "考試": "📝", "攜帶": "🎒", "叮嚀": "📢", "其他": "✏️" };

  window.CS = { DEMO, CFG, TT, CLS, qs, classInfo, api, setApi, link, get, post, store, sstore, seatList, seatText,
    today, dateLabel, weekday, nowHM, WEEK, countViews, imgSrc, esc, linkify, sleep, KINDS, resetDemo: () => Demo.reset() };
})();
