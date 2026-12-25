/* مراجعة حضارة أوروبا في العصور الوسطى — تطبيق ثابت يعمل بلا خادم */
const LS = 'hwd_review_v1';
const DAY = 86400000;
const INTERVALS = [1, 3, 7, 21]; // أيام لكل صندوق

let DATA = [];
let S = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(LS)) || {};
    return { seen: s.seen || {}, cards: s.cards || {}, examBest: s.examBest || 0, examRuns: s.examRuns || 0 };
  } catch (e) { return { seen: {}, cards: {}, examBest: 0, examRuns: 0 }; }
}
function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) {} }

const $ = id => document.getElementById(id);
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const esc = s => (s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const provLine = q => q.prov.map(p => `${p.year} — ${p.examiner}`).join(' · ');
const pad = n => String(n).padStart(2, '0');

/* ---------- routing ---------- */
function go(scr) {
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('active', s.id === 'screen-' + scr));
  const home = scr === 'home';
  $('backBtn').hidden = home;
  window.scrollTo(0, 0);
  if (home) renderHome();
  if (scr === 'm1') m1Start();
  if (scr === 'm2') m2Start();
  if (scr === 'm3') m3Start();
  if (scr === 'm4') m4Start();
  if (location.hash !== '#' + scr) history.replaceState(null, '', '#' + scr);
}
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));
$('backBtn').addEventListener('click', () => go('home'));


/* ---------- home ---------- */
function dueCount() {
  const now = Date.now();
  return DATA.filter(q => { const c = S.cards[q.id]; return !c || c.due <= now; }).length;
}
function renderHome() {
  const seen = Object.keys(S.seen).length;
  $('homeStats').innerHTML = `
    <div><b>${seen} من ${DATA.length}</b>أسئلة شوهدت</div>
    <div><b>${dueCount()}</b>بطاقات مستحقة اليوم</div>
    <div><b>${S.examBest ? S.examBest + '/4' : '—'}</b>أفضل محاكاة</div>`;
}

/* ---------- 60s prompt ---------- */
function wirePrompt(prefix) {
  const box = $(prefix + 'prompt'), bar = $(prefix + 'timerbar'), span = bar.querySelector('span');
  box.hidden = false;
  let id = null;
  const startBtn = $(prefix + 'timer'), skipBtn = $(prefix + 'skip');
  startBtn.onclick = () => {
    if (id) return;
    bar.hidden = false; let left = 60; span.style.width = '100%';
    startBtn.textContent = '٦٠ ثانية…';
    id = setInterval(() => {
      left--; span.style.width = Math.max(0, left / 60 * 100) + '%';
      if (left <= 0) { clearInterval(id); id = null; startBtn.textContent = 'خلص الوقت'; }
    }, 1000);
  };
  skipBtn.onclick = () => { box.hidden = true; if (id) clearInterval(id); };
  return { hide() { box.hidden = true; if (id) clearInterval(id); } };
}

/* ---------- reveal helper ---------- */
function revealHTML(q) {
  let h = `<div class="skelbox"><b>الهيكل:</b> ${q.skeleton.map(esc).join(' &gt; ')}</div>`;
  h += `<h3>المقدمة</h3><p>${esc(q.intro)}</p>`;
  q.sections.forEach(s => { h += `<h3>${esc(s.label)}</h3><p>${esc(s.body)}</p>`; });
  h += `<h3>الخاتمة</h3><p>${esc(q.conclusion)}</p>`;
  if (q.note) h += `<p style="font-size:12px;color:#6b6355;border-top:1px dashed #e2dbcb;padding-top:6px">${esc(q.note)}</p>`;
  return h;
}

/* ---------- MODE 1: ركّب الهيكل ---------- */
let m1 = { i: 0, order: [], pos: 0, prompt: null };
function m1Start() {
  const q = DATA[m1.i];
  S.seen[q.id] = 1; save();
  $('m1count').textContent = `سؤال ${m1.i + 1} من ${DATA.length}`;
  $('m1q').textContent = q.q;
  $('m1prov').textContent = provLine(q);
  $('m1answer').innerHTML = '';
  $('m1reveal').innerHTML = '';
  $('m1prog').textContent = `الهيكل: 0 من ${q.skeleton.length}`;
  m1.pos = 0;
  m1.order = shuffle(q.skeleton.map((b, idx) => ({ b, idx })));
  const chips = $('m1chips'); chips.innerHTML = '';
  m1.order.forEach((item, k) => {
    const btn = document.createElement('button');
    btn.className = 'chip'; btn.textContent = item.b; btn.dataset.idx = item.idx;
    btn.addEventListener('click', () => m1Tap(btn, item, q));
    chips.appendChild(btn);
  });
  if (m1.prompt) m1.prompt.hide();
  m1.prompt = wirePrompt('m1');
}
function m1Tap(btn, item, q) {
  if (btn.classList.contains('locked')) return;
  if (item.idx === m1.pos) {
    btn.classList.add('locked'); btn.disabled = true;
    const line = $('m1answer');
    const tag = document.createElement('span');
    tag.className = 'chip small locked'; tag.textContent = (m1.pos + 1) + '. ' + item.b;
    line.appendChild(tag);
    m1.pos++;
    $('m1prog').textContent = `الهيكل: ${m1.pos} من ${q.skeleton.length}`;
    if (m1.pos === q.skeleton.length) m1Done(q);
  } else {
    btn.classList.add('wrong');
    setTimeout(() => btn.classList.remove('wrong'), 320);
  }
}
function m1Done(q) {
  if (m1.prompt) m1.prompt.hide();
  $('m1reveal').innerHTML = `<div class="result ok">تم ترتيب الهيكل ✔ — دي الإجابة كاملة</div>
    <div class="reveal">${revealHTML(q)}</div>
    <button class="btn wide" id="m1next">السؤال التالي</button>`;
  $('m1next').onclick = () => { m1.i = (m1.i + 1) % DATA.length; m1Start(); };
}

/* ---------- MODE 2: بطاقات ---------- */
let m2 = { q: null, prompt: null, queue: [] };
function m2Start() {
  const now = Date.now();
  const due = DATA.filter(q => { const c = S.cards[q.id]; return !c || c.due <= now; });
  m2.queue = due.length ? due : DATA.slice();
  m2Next();
}
function m2Next() {
  if (!m2.queue.length) { m2.queue = DATA.slice(); }
  const q = m2.queue.shift();
  m2.q = q; S.seen[q.id] = 1; save();
  $('m2q').textContent = q.q;
  $('m2prov').textContent = provLine(q);
  $('m2count').textContent = `بطاقة ${Object.keys(S.seen).length} من ${DATA.length}`;
  $('m2due').textContent = `${dueCount()} مستحقة اليوم`;
  $('m2answer').hidden = true; $('m2answer').innerHTML = '';
  $('m2rate').hidden = true; $('m2show').hidden = false;
  if (m2.prompt) m2.prompt.hide();
  m2.prompt = wirePrompt('m2');
  $('m2show').onclick = () => {
    if (m2.prompt) m2.prompt.hide();
    $('m2answer').innerHTML = revealHTML(q);
    $('m2answer').hidden = false;
    $('m2show').hidden = true;
    $('m2rate').hidden = false;
  };
}
document.querySelectorAll('#m2rate [data-rate]').forEach(b => b.addEventListener('click', () => {
  const q = m2.q, ok = b.dataset.rate === '1';
  const c = S.cards[q.id] || { box: 0, due: 0 };
  let box = ok ? Math.min((c.box || 0) + 1, INTERVALS.length - 1) : 0;
  S.cards[q.id] = { box, due: Date.now() + INTERVALS[box] * DAY };
  save(); m2Next();
}));

/* ---------- MODE 3: النقاط الدخيلة ---------- */
let m3 = { q: null, correct: [], wrong: [], picked: new Set() };
function m3Start() {
  const q = DATA[Math.floor(Math.random() * DATA.length)];
  m3.q = q; S.seen[q.id] = 1; save();
  $('m3q').textContent = q.q;
  $('m3prov').textContent = provLine(q);
  const pool = shuffle(q.skeleton.slice());
  const correct = pool.slice(0, 5);
  if (correct.length < 5) q.sections.forEach(s => { if (correct.length < 5) correct.push(s.label); });
  const others = DATA.filter(x => x.id !== q.id);
  const wrong = [];
  while (wrong.length < 3) {
    const o = others[Math.floor(Math.random() * others.length)];
    const b = o.skeleton[Math.floor(Math.random() * o.skeleton.length)];
    if (b && !wrong.includes(b) && !correct.includes(b)) wrong.push(b);
    if (wrong.length >= 3) break;
    if (Math.random() < 0.02) break;
  }
  m3.correct = correct; m3.wrong = wrong; m3.picked = new Set();
  const all = shuffle(correct.concat(wrong));
  const box = $('m3chips'); box.innerHTML = '';
  all.forEach(t => {
    const b = document.createElement('button');
    b.className = 'chip'; b.textContent = t; b.dataset.t = t;
    b.addEventListener('click', () => {
      if (b.dataset.done) return;
      b.classList.toggle('picked');
      if (m3.picked.has(t)) m3.picked.delete(t); else m3.picked.add(t);
    });
    box.appendChild(b);
  });
  $('m3result').innerHTML = '';
  $('m3check').onclick = m3Check;
}
function m3Check() {
  let good = 0, bad = 0, miss = 0;
  document.querySelectorAll('#m3chips .chip').forEach(b => {
    const t = b.dataset.t, isC = m3.correct.includes(t), isP = m3.picked.has(t);
    b.dataset.done = '1'; b.classList.remove('picked');
    if (isC && isP) { b.classList.add('right'); good++; }
    else if (isC && !isP) { b.classList.add('missed'); miss++; }
    else if (!isC && isP) { b.classList.add('wrong'); bad++; }
  });
  const total = m3.correct.length;
  const ok = good >= total - 1;
  $('m3result').innerHTML = `<div class="result ${ok ? 'ok' : 'bad'}">صحيح ${good} من ${total}${bad ? ` — ${bad} نقطة دخيلة اخترتها` : ''}${miss ? ` — ${miss} فاتتك` : ''}</div>
    <button class="btn wide" id="m3next">نقطة جديدة</button>`;
  $('m3next').onclick = m3Start;
}

/* ---------- MODE 4: محاكاة ---------- */
const EXAM_MS = 2 * 60 * 60 * 1000;
let m4 = { endTs: 0, qs: [], tick: null, prompt: null };
function m4Start() {
  const saved = JSON.parse(localStorage.getItem('hwd_exam') || 'null');
  $('m4best').textContent = S.examBest ? `أفضل نتيجة ${S.examBest}/4` : 'لا محاكاة سابقة';
  if (saved && saved.endTs > Date.now() - EXAM_MS && saved.qs && saved.qs.length === 2 && !saved.done) {
    m4.endTs = saved.endTs; m4.qs = saved.qs.map(id => DATA.find(q => q.id === id)).filter(Boolean);
    m4Run();
  } else {
    $('m4setup').hidden = false; $('m4run').hidden = true;
    $('m4clock').textContent = '02:00:00';
  }
  $('m4start').onclick = () => {
    const hw = DATA.filter(q => q.section === 'huwaida');
    const pick = shuffle(hw).slice(0, 2);
    m4.qs = pick; m4.endTs = Date.now() + EXAM_MS;
    localStorage.setItem('hwd_exam', JSON.stringify({ endTs: m4.endTs, qs: pick.map(q => q.id), done: false }));
    m4Run();
  };
  $('m4submit').onclick = m4Submit;
}
function m4Run() {
  $('m4setup').hidden = true; $('m4run').hidden = false;
  const herProv = q => q.prov.filter(p => p.examiner.includes('هويدا')).map(p => `${p.year} — ${p.examiner}`).join(' · ');
  const herQ = q => q.qHer || q.q;
  $('m4q1').innerHTML = `<div class="qtext">${esc(herQ(m4.qs[0]))}</div><div class="prov">${esc(herProv(m4.qs[0]))}</div>`;
  $('m4q2').innerHTML = `<div class="qtext">${esc(herQ(m4.qs[1]))}</div><div class="prov">${esc(herProv(m4.qs[1]))}</div>`;
  $('m4answers').innerHTML = ''; $('m4rate').hidden = true; $('m4submit').hidden = false;
  if (m4.prompt) m4.prompt.hide();
  m4.prompt = wirePrompt('m4');
  if (m4.tick) clearInterval(m4.tick);
  m4.tick = setInterval(m4Clock, 1000); m4Clock();
}
function m4Clock() {
  let left = Math.max(0, m4.endTs - Date.now());
  const h = Math.floor(left / 3600000), m = Math.floor(left % 3600000 / 60000), s = Math.floor(left % 60000 / 1000);
  $('m4clock').textContent = `${pad(h)}:${pad(m)}:${pad(s)}`;
  if (left === 0) { clearInterval(m4.tick); m4Submit(); }
}
function m4Submit() {
  if (m4.tick) clearInterval(m4.tick);
  if (m4.prompt) m4.prompt.hide();
  $('m4submit').hidden = true;
  $('m4answers').innerHTML = `<div class="result ok">الوقت انتهى أو سلّمت — دي الإجابتان</div>` +
    m4.qs.map((q, i) => `<div class="reveal"><h3>السؤال ${i + 1}</h3><div class="qtext" style="font-size:13.5px;margin-bottom:8px">${esc(q.qHer || q.q)}</div>${revealHTML(q)}</div>`).join('');
  $('m4rate').hidden = false;
  localStorage.setItem('hwd_exam', JSON.stringify({ endTs: 0, qs: [], done: true }));
}
document.querySelectorAll('#m4rate [data-score]').forEach(b => b.addEventListener('click', () => {
  const sc = +b.dataset.score;
  S.examRuns++; if (sc > S.examBest) S.examBest = sc; save();
  $('m4best').textContent = `أفضل نتيجة ${S.examBest}/4`;
  $('m4rate').hidden = true;
  $('m4answers').insertAdjacentHTML('beforeend', `<button class="btn wide" id="m4again">محاكاة جديدة</button>`);
  $('m4again').onclick = () => { localStorage.removeItem('hwd_exam'); m4Start(); };
}));

/* ---------- boot ---------- */
fetch('questions.json').then(r => r.json()).then(d => {
  DATA = d.questions;
  const h = (location.hash || '#home').slice(1);
  go(['m1', 'm2', 'm3', 'm4'].includes(h) ? h : 'home');
}).catch(() => {
  $('app').innerHTML = '<div style="padding:20px;line-height:2">تعذر تحميل بيانات الأسئلة من <code>questions.json</code>.<br>افتح الموقع من رابطه على الإنترنت (GitHub Pages) لا من ملف على جهازك، لأن المتصفح يمنع قراءة الملف في هذه الحالة.</div>';
});
window.addEventListener('hashchange', () => {
  const h = (location.hash || '#home').slice(1);
  go(['m1', 'm2', 'm3', 'm4'].includes(h) ? h : 'home');
});
