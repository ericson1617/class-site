/**
 * 班級網站：Google 試算表後台（一個班一份試算表）
 *
 * 用法（只要做一次，約 5 分鐘）：
 *  1. 新建一份 Google 試算表，取名例如「705 班級網站」→「擴充功能 → Apps Script」，刪掉原本內容，把這整份貼上。
 *  2. 把下面的 ADMIN_PASSWORD 改成你自己的導師密碼，按「儲存」。
 *  3. 右上「部署 → 新增部署作業」，類型選「網頁應用程式」：
 *       執行身分：我　　誰可以存取：所有人　→ 部署 → 授權（會問試算表與雲端硬碟權限，相簿照片存在你的雲端硬碟）。
 *  4. 複製「網頁應用程式」網址（https://script.google.com/macros/s/……/exec），貼到網站的「導師後台」。
 *  之後若改了這份程式：「部署 → 管理部署作業 → 編輯（鉛筆）→ 版本：新版本 → 部署」，網址不會變。
 *
 * 學生姓名、密碼、照片都只存在你的試算表與雲端硬碟（照片不公開分享），網站上公開的只有座號。
 */

const ADMIN_PASSWORD = '請改成你的密碼';

const TZ = 'Asia/Taipei';
const PUBLIC_CONTACT_DAYS = 60;           // 聯絡簿公開最近幾筆

/* 每個工作表的欄位：[程式用名稱, 試算表標題] */
const TABLES = {
  students: ['學生', [['seat', '座號'], ['name', '姓名'], ['pw', '密碼'], ['note', '備註']]],
  contact:  ['聯絡簿', [['id', '編號'], ['date', '日期'], ['items', '內容'], ['updated', '更新時間']]],
  posts:    ['公佈欄', [['id', '編號'], ['time', '時間'], ['title', '標題'], ['body', '內容'], ['pin', '置頂'], ['hidden', '隱藏']]],
  hw:       ['作業', [['id', '編號'], ['created', '建立時間'], ['title', '名稱'], ['subject', '科目'], ['due', '截止日'], ['target', '對象座號'],
                     ['checked', '已檢查'], ['missing', '缺交座號'], ['late', '補交座號'], ['excused', '免交座號']]],
  msgs:     ['個人叮嚀', [['id', '編號'], ['time', '時間'], ['to', '對象座號'], ['text', '內容']]],
  polls:    ['投票', [['id', '編號'], ['time', '時間'], ['q', '題目'], ['options', '選項'], ['multi', '複選'], ['status', '狀態'], ['show', '結果公開'], ['deadline', '截止']]],
  votes:    ['投票紀錄', [['poll', '投票編號'], ['seat', '座號'], ['choice', '選擇'], ['time', '時間']]],
  albums:   ['相簿', [['id', '編號'], ['title', '標題'], ['date', '日期'], ['desc', '說明']]],
  photos:   ['照片', [['id', '編號'], ['album', '相簿編號'], ['full', '原圖檔案ID'], ['thumb', '縮圖檔案ID'], ['time', '時間']]]
};
const DEFAULT_SETTINGS = { className: '', teacher: '', motto: '', albumPw: '' };

/* ---------- 讀取：公開資料（不含姓名、密碼、照片） ---------- */
function doGet(e) {
  const cache = CacheService.getScriptCache();
  const hit = cache.get('public');
  if (hit) return out_(hit);
  const body = JSON.stringify(public_());
  cache.put('public', body, 10);
  return out_(body);
}

function public_() {
  const s = settings_();
  const students = load_('students');
  const votes = load_('votes');
  const photos = load_('photos');
  return {
    ok: true,
    settings: { className: s.className, teacher: s.teacher, motto: s.motto, albumLocked: true },
    seats: students.map(x => x.seat),
    contact: load_('contact').sort(byDesc_('date')).slice(0, PUBLIC_CONTACT_DAYS).map(c => ({ id: c.id, date: c.date, items: c.items })),
    posts: load_('posts').filter(p => !p.hidden).map(p => ({ id: p.id, time: p.time, title: p.title, body: p.body, pin: p.pin })),
    hw: load_('hw').map(h => ({ id: h.id, title: h.title, subject: h.subject, due: h.due, target: h.target, checked: h.checked })),
    polls: load_('polls').map(p => pollPublic_(p, votes)),
    albums: load_('albums').map(a => ({ id: a.id, title: a.title, date: a.date, desc: a.desc, count: photos.filter(x => x.album === a.id).length }))
  };
}

function pollPublic_(p, votes) {
  const mine = votes.filter(v => v.poll === p.id);
  const open = p.status === 'open' && !(p.deadline && today_() > p.deadline);
  const o = { id: p.id, time: p.time, q: p.q, options: p.options, multi: p.multi, open: open, show: p.show, deadline: p.deadline, voters: mine.length };
  if (p.show === 'always' || (!open && p.show !== 'teacher')) o.counts = counts_(p, mine);
  return o;
}
function counts_(p, mine) {
  const c = p.options.map(() => 0);
  mine.forEach(v => v.choice.forEach(i => { if (i >= 0 && i < c.length) c[i]++; }));
  return c;
}

/* ---------- 寫入 ---------- */
function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json_({ ok: false, error: '資料格式錯誤' }); }
  try {
    if (req.action === 'student') return json_(student_(req));
    if (req.action === 'album') return json_(album_(req));
    if (req.action === 'admin') return json_(admin_(req));
    return json_({ ok: false, error: '不認得的動作' });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
}

/* 學生用座號＋密碼登入，看自己的缺交、叮嚀，投票 */
function login_(seat, pw) {
  seat = Number(seat);
  const cache = CacheService.getScriptCache();
  const key = 'fail:' + seat;
  const fails = Number(cache.get(key) || 0);
  if (fails >= 8) throw new Error('密碼錯太多次，請 10 分鐘後再試，或問導師');
  const st = load_('students').find(x => x.seat === seat);
  if (!st || !st.pw || String(pw || '').trim() !== st.pw) {
    Utilities.sleep(900);
    cache.put(key, String(fails + 1), 600);
    throw new Error('座號或密碼不對');
  }
  cache.remove(key);
  return st;
}

function student_(req) {
  const st = login_(req.seat, req.pw);
  if (req.op === 'vote') {
    const lock = LockService.getScriptLock(); lock.waitLock(15000);
    try {
      const polls = load_('polls');
      const p = polls.find(x => x.id === req.poll);
      if (!p) throw new Error('找不到這個投票');
      if (p.status !== 'open' || (p.deadline && today_() > p.deadline)) throw new Error('投票已經結束了');
      let choice = (Array.isArray(req.choice) ? req.choice : []).map(Number).filter(i => i >= 0 && i < p.options.length);
      choice = choice.filter((x, i, a) => a.indexOf(x) === i);
      if (!choice.length) throw new Error('請先選一個選項');
      if (!p.multi) choice = choice.slice(0, 1);
      const votes = load_('votes').filter(v => !(v.poll === p.id && v.seat === st.seat));
      votes.push({ poll: p.id, seat: st.seat, choice: choice, time: now_() });
      save_('votes', votes);
    } finally { lock.releaseLock(); }
    CacheService.getScriptCache().remove('public');
  }
  return Object.assign({ ok: true }, me_(st));
}

function me_(st) {
  const hw = load_('hw').filter(h => !h.target.length || h.target.indexOf(st.seat) >= 0).map(h => ({
    id: h.id, title: h.title, subject: h.subject, due: h.due, status: statusOf_(h, st.seat)
  }));
  const votes = load_('votes');
  const polls = load_('polls').map(p => {
    const o = pollPublic_(p, votes);
    const v = votes.find(x => x.poll === p.id && x.seat === st.seat);
    o.mine = v ? v.choice : null;
    if (v && p.show === 'voted') o.counts = counts_(p, votes.filter(x => x.poll === p.id));
    return o;
  });
  const msgs = load_('msgs').filter(m => !m.to.length || m.to.indexOf(st.seat) >= 0).sort(byDesc_('time')).slice(0, 30)
    .map(m => ({ id: m.id, time: m.time, text: m.text }));
  return { me: { seat: st.seat, name: st.name }, hw: hw, polls: polls, msgs: msgs };
}

function statusOf_(h, seat) {
  if (h.excused.indexOf(seat) >= 0) return 'excused';
  if (h.late.indexOf(seat) >= 0) return 'late';
  if (h.missing.indexOf(seat) >= 0) return 'missing';
  return h.checked ? 'done' : 'pending';
}

/* 相簿：要相簿密碼，或學生座號＋密碼 */
function album_(req) {
  const s = settings_();
  if (req.password && ADMIN_PASSWORD !== '請改成你的密碼' && String(req.password) === ADMIN_PASSWORD) { /* 導師 */ }
  else if (req.seat) login_(req.seat, req.spw);
  else if (!s.albumPw || String(req.pw || '').trim() !== s.albumPw) { Utilities.sleep(900); throw new Error(s.albumPw ? '相簿密碼不對' : '導師還沒設定相簿密碼'); }
  const photos = load_('photos');
  if (req.op === 'thumbs') {
    const list = photos.filter(p => p.album === String(req.album)).map(p => ({ id: p.id, thumb: b64_(p.thumb) }));
    return { ok: true, photos: list };
  }
  if (req.op === 'img') {
    const p = photos.find(x => x.id === String(req.id));
    if (!p) throw new Error('找不到這張照片');
    return { ok: true, id: p.id, img: b64_(p.full) };
  }
  return { ok: true };
}
function b64_(fileId) {
  try { return Utilities.base64Encode(DriveApp.getFileById(fileId).getBlob().getBytes()); } catch (e) { return ''; }
}

/* ---------- 導師後台 ---------- */
function admin_(req) {
  if (ADMIN_PASSWORD === '請改成你的密碼') throw new Error('請先在 Apps Script 裡把 ADMIN_PASSWORD 改成你的密碼，再重新部署');
  if (String(req.password || '') !== ADMIN_PASSWORD) { Utilities.sleep(1000); throw new Error('密碼錯誤'); }
  const op = String(req.op || 'all');
  if (op === 'all') return all_();
  if (op === 'photo.add') return photoAdd_(req);

  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const it = req.item || {};
    if (op === 'settings') {
      const s = settings_(), n = req.settings || {};
      ['className', 'teacher', 'motto', 'albumPw'].forEach(k => { if (typeof n[k] === 'string') s[k] = clean_(n[k], k === 'motto' ? 200 : 40); });
      PropertiesService.getScriptProperties().setProperty('settings', JSON.stringify(s));
    } else if (op === 'students') {
      const seen = {};
      const list = (req.students || []).map(x => ({ seat: Math.round(Number(x.seat)), name: clean_(x.name, 20), pw: clean_(x.pw, 12), note: clean_(x.note, 100) }))
        .filter(x => x.seat > 0 && x.seat < 100 && !seen[x.seat] && (seen[x.seat] = 1));
      list.forEach(x => { if (!x.pw) x.pw = newPw_(); });
      list.sort((a, b) => a.seat - b.seat);
      save_('students', list);
    } else if (op === 'contact.save') {
      const date = String(it.date || '').slice(0, 10);
      if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error('日期格式不對');
      const items = (it.items || []).map(x => ({ k: clean_(x.k, 8) || '其他', t: clean_(x.t, 300) })).filter(x => x.t).slice(0, 20);
      upsert_('contact', { id: it.id || date, date: date, items: items, updated: now_() }, it.id ? 'id' : 'date');
    } else if (op === 'post.save') {
      if (!clean_(it.title, 60)) throw new Error('請寫標題');
      upsert_('posts', { id: it.id || uid_(), time: it.time || now_(), title: clean_(it.title, 60), body: long_(it.body, 3000), pin: !!it.pin, hidden: !!it.hidden }, 'id');
    } else if (op === 'hw.save') {          // 一份或多份作業（item 或 items）
      const all = load_('hw');
      [].concat(req.items || it).forEach(x => {
        if (!clean_(x.title, 60)) throw new Error('請寫作業名稱');
        const old = all.find(h => h.id === x.id);
        const row = {
          id: x.id || uid_(), created: (old && old.created) || now_(), title: clean_(x.title, 60), subject: clean_(x.subject, 12), due: String(x.due || '').slice(0, 10),
          target: seats_(x.target), checked: !!x.checked, missing: seats_(x.missing), late: seats_(x.late), excused: seats_(x.excused)
        };
        if (old) all[all.indexOf(old)] = row; else all.push(row);
      });
      save_('hw', all);
    } else if (op === 'hw.bulk') {          // 一次替很多份作業 × 很多位學生改狀態
      const ids = req.ids || [], seats = seats_(req.seats), status = req.status;
      if (['done', 'missing', 'late', 'excused'].indexOf(status) < 0) throw new Error('不認得的狀態');
      const all = load_('hw');
      all.forEach(h => {
        if (ids.indexOf(h.id) < 0) return;
        h.checked = true;
        ['missing', 'late', 'excused'].forEach(k => { h[k] = h[k].filter(x => seats.indexOf(x) < 0); });
        if (status !== 'done') h[status] = h[status].concat(seats).sort((a, b) => a - b);
      });
      save_('hw', all);
    } else if (op === 'msg.save') {
      if (!clean_(it.text, 500)) throw new Error('請寫內容');
      upsert_('msgs', { id: it.id || uid_(), time: it.time || now_(), to: seats_(it.to), text: long_(it.text, 1000) }, 'id');
    } else if (op === 'poll.save') {
      const opts = (it.options || []).map(x => clean_(x, 40)).filter(Boolean).slice(0, 12);
      if (!clean_(it.q, 100)) throw new Error('請寫投票題目');
      if (opts.length < 2) throw new Error('至少要兩個選項');
      upsert_('polls', { id: it.id || uid_(), time: it.time || now_(), q: clean_(it.q, 100), options: opts, multi: !!it.multi,
        status: it.status === 'closed' ? 'closed' : 'open', show: ['always', 'voted', 'closed', 'teacher'].indexOf(it.show) >= 0 ? it.show : 'closed',
        deadline: String(it.deadline || '').slice(0, 10) }, 'id');
    } else if (op === 'poll.reset') {
      save_('votes', load_('votes').filter(v => v.poll !== req.id));
    } else if (op === 'album.save') {
      if (!clean_(it.title, 40)) throw new Error('請寫相簿名稱');
      upsert_('albums', { id: it.id || uid_(), title: clean_(it.title, 40), date: String(it.date || '').slice(0, 10), desc: clean_(it.desc, 200) }, 'id');
    } else if (op === 'photo.del') {
      const ids = req.ids || [];
      const keep = [];
      load_('photos').forEach(p => { if (ids.indexOf(p.id) >= 0) trash_(p); else keep.push(p); });
      save_('photos', keep);
    } else if (/\.del$/.test(op)) {
      const key = op.split('.')[0];
      if (['contact', 'posts', 'post', 'hw', 'msgs', 'msg', 'polls', 'poll', 'albums', 'album'].indexOf(key) < 0) throw new Error('不認得的動作');
      const t = { post: 'posts', msg: 'msgs', poll: 'polls', album: 'albums' }[key] || key;
      const ids = [].concat(req.ids || req.id || []);
      save_(t, load_(t).filter(x => ids.indexOf(x.id) < 0));
      if (t === 'polls') save_('votes', load_('votes').filter(v => ids.indexOf(v.poll) < 0));
      if (t === 'albums') {
        const keep = [];
        load_('photos').forEach(p => { if (ids.indexOf(p.album) >= 0) trash_(p); else keep.push(p); });
        save_('photos', keep);
      }
    } else {
      throw new Error('不認得的動作');
    }
  } finally { lock.releaseLock(); }
  CacheService.getScriptCache().remove('public');
  return all_();
}

function all_() {
  return {
    ok: true, settings: settings_(), students: load_('students'), contact: load_('contact').sort(byDesc_('date')),
    posts: load_('posts'), hw: load_('hw'), msgs: load_('msgs').sort(byDesc_('time')), polls: load_('polls'),
    votes: load_('votes'), albums: load_('albums'), photos: load_('photos').map(p => ({ id: p.id, album: p.album, time: p.time }))
  };
}

/* 上傳一張照片（網頁已先縮小成 1600px 與 360px 縮圖），存到雲端硬碟，不公開分享 */
function photoAdd_(req) {
  const albums = load_('albums');
  if (!albums.some(a => a.id === req.album)) throw new Error('找不到相簿');
  const folder = folder_();
  const id = uid_();
  const full = folder.createFile(Utilities.newBlob(Utilities.base64Decode(req.full), 'image/jpeg', id + '.jpg'));
  const thumb = folder.createFile(Utilities.newBlob(Utilities.base64Decode(req.thumb), 'image/jpeg', id + '-s.jpg'));
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const photos = load_('photos');
    photos.push({ id: id, album: req.album, full: full.getId(), thumb: thumb.getId(), time: now_() });
    save_('photos', photos);
  } finally { lock.releaseLock(); }
  CacheService.getScriptCache().remove('public');
  return { ok: true, id: id };
}
function folder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('folderId');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) {} }
  const f = DriveApp.createFolder('班級網站相簿（' + SpreadsheetApp.getActiveSpreadsheet().getName() + '）');
  props.setProperty('folderId', f.getId());
  return f;
}
function trash_(p) {
  [p.full, p.thumb].forEach(fid => { try { DriveApp.getFileById(fid).setTrashed(true); } catch (e) {} });
}

/* ---------- 試算表讀寫 ---------- */
const LIST_FIELDS = ['target', 'missing', 'late', 'excused', 'to'];
const BOOL_FIELDS = ['pin', 'hidden', 'checked', 'multi'];

function sheet_(key) {
  const [name, cols] = TABLES[key];
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, cols.length).setValues([cols.map(c => c[1])]).setFontWeight('bold').setBackground('#dbeafe');
    sh.setFrozenRows(1);
  }
  return sh;
}

function load_(key) {
  const cols = TABLES[key][1];
  const sh = sheet_(key);
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  return sh.getRange(2, 1, n, cols.length).getValues().filter(r => r.some(v => v !== '')).map(r => {
    const o = {};
    cols.forEach(([k], i) => {
      let v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, TZ, (k === 'date' || k === 'due' || k === 'deadline') ? 'yyyy-MM-dd' : 'yyyy-MM-dd HH:mm');
      v = String(v == null ? '' : v);
      if (k === 'seat') v = Number(v);
      else if (LIST_FIELDS.indexOf(k) >= 0) v = seats_(v);
      else if (BOOL_FIELDS.indexOf(k) >= 0) v = v === '是' || v === 'TRUE' || v === 'true';
      else if (k === 'options') v = v ? v.split('｜') : [];
      else if (k === 'choice') v = v ? v.split(',').map(Number) : [];
      else if (k === 'items') v = v.split('\n').map(line => { const m = line.match(/^(.{1,8}?)[:：]\s*(.*)$/); return m ? { k: m[1], t: m[2] } : { k: '其他', t: line }; }).filter(x => x.t);
      o[k] = v;
    });
    return o;
  });
}

function save_(key, rows) {
  const cols = TABLES[key][1];
  const sh = sheet_(key);
  const data = rows.map(o => cols.map(([k]) => {
    const v = o[k];
    if (LIST_FIELDS.indexOf(k) >= 0) return (v || []).join(',');
    if (BOOL_FIELDS.indexOf(k) >= 0) return v ? '是' : '';
    if (k === 'options') return (v || []).join('｜');
    if (k === 'choice') return (v || []).join(',');
    if (k === 'items') return (v || []).map(x => x.k + '：' + x.t).join('\n');
    return v == null ? '' : String(v);
  }));
  const old = sh.getLastRow() - 1;
  if (old > 0) sh.getRange(2, 1, old, cols.length).clearContent();
  if (data.length) {
    if (sh.getMaxRows() < data.length + 1) sh.insertRowsAfter(sh.getMaxRows(), data.length + 1 - sh.getMaxRows());
    sh.getRange(2, 1, data.length, cols.length).setNumberFormat('@').setValues(data);
  }
}

function upsert_(key, obj, by) {
  const rows = load_(key);
  const i = rows.findIndex(r => String(r[by]) === String(obj[by]));
  if (i >= 0) rows[i] = obj; else rows.push(obj);
  save_(key, rows);
}

/* ---------- 小工具 ---------- */
function settings_() {
  let s = {};
  try { s = JSON.parse(PropertiesService.getScriptProperties().getProperty('settings') || '{}'); } catch (e) {}
  return Object.assign({}, DEFAULT_SETTINGS, s);
}
function seats_(v) {
  const a = Array.isArray(v) ? v : String(v || '').split(/[^0-9]+/);
  return a.map(Number).filter(x => x > 0 && x < 100).filter((x, i, arr) => arr.indexOf(x) === i).sort((a, b) => a - b);
}
function newPw_() { return String(Math.floor(1000 + Math.random() * 9000)); }
function uid_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 10); }
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function byDesc_(k) { return (a, b) => String(b[k]).localeCompare(String(a[k])); }
function clean_(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
function long_(s, n) { return String(s == null ? '' : s).replace(/\r/g, '').trim().slice(0, n); }
function out_(text) { return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.JSON); }
function json_(o) { return out_(JSON.stringify(o)); }
