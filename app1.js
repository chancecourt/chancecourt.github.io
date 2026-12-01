const ls = {get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: k => { try { localStorage.removeItem(k); } catch (e) {} }};
let lang = ls.get('courtLang') || 'ar';
const S = {info:null, date:null, dur:60, type:'beach', days:{}, pin:null, pick:null, tab:'all', now0:-1, t0:Date.now(), mine:[], all:null, permWd:[]};
const $ = id => document.getElementById(id);
const t = k => T[lang][k];
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const api = async (fn, ...a) => {
let j;
try { const r = await fetch(EXEC, {method: 'POST', body: JSON.stringify({fn: fn, args: a})}); j = await r.json(); }
catch (e) { throw new Error('E_NET'); }
if (j.error) throw new Error(j.error);
return j.result;
};
const errText = e => { const m = String((e && e.message) || e).match(/E_([A-Z]+)(.*)/); if (!m) return t('E').NET; return (t('E')[m[1]] || t('E').NET) + (m[1] === 'BOOKCLASH' ? m[2].trim() : ''); };
const toast = msg => { const el = $('toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('show'), 3200); };
const nowMin = () => S.now0 + Math.floor((Date.now() - S.t0) / 60000);
const SAR = () => { const x = document.querySelector('.sar'); return x ? x.outerHTML : 'SAR'; };
const price = ty => S.info.types[ty] + ' ' + SAR();
const fmtTime = m => { const h24 = Math.floor(m / 60) % 24, mm = String(m % 60).padStart(2, '0'); const h = h24 % 12 || 12; return h + ':' + mm + ' ' + (h24 < 12 ? t('am') : t('pm')); };
const range = (s, d) => fmtTime(s) + ' - ' + fmtTime(s + d);
const parse = d => { const p = d.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
const iso = dt => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
const addDays = (d, n) => { const x = parse(d); x.setDate(x.getDate() + n); return iso(x); };
const fmtDate = d => { const x = parse(d); return t('days')[x.getDay()] + ' ' + x.getDate() + '/' + (x.getMonth() + 1); };
const waLink = (phone, text) => { let p = String(phone).replace(/\D/g, ''); if (p.startsWith('00')) p = p.slice(2); else if (p.length === 10 && p.startsWith('05')) p = '966' + p.slice(1); else if (p.length === 9 && p.startsWith('5')) p = '966' + p; return 'https://wa.me/' + p + '?text=' + encodeURIComponent(text); };
const waMsg = (b, date) => t('waCancel')(b.name, S.info.courtName, fmtDate(date), range(b.start, b.duration));
const armed = (btn, label, warn) => { if (btn.dataset.armed) return true; btn.dataset.armed = '1'; btn.textContent = warn || t('sure'); setTimeout(() => { if (btn.isConnected && !btn.disabled) { delete btn.dataset.armed; btn.textContent = label; } }, 5000); return false; };

function applyLang() {
document.documentElement.lang = lang; document.documentElement.dir = t('dir');
document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); });
$('langBtn').textContent = t('other');
$('adminBtn').textContent = $('adminView').hidden ? t('admin') : t('exit');
if (!S.info) return;
renderDays(); renderDay(); renderMine();
if (!$('bookVeil').hidden && !$('bookFormWrap').hidden) renderSheet();
if (S.pin) { renderAll(); fillPermForm(); loadPerms(); }
}
/* ---------- public ---------- */
function dayBtn(d, active) { const x = parse(d), isToday = d === S.info.today; return '<button type="button" class="day" data-d="' + d + '" aria-pressed="' + (d === active) + '"><small>' + esc(isToday ? t('today') : t('days')[x.getDay()]) + '</small><b>' + x.getDate() + '</b><small>' + (x.getMonth() + 1) + '/' + String(x.getFullYear()).slice(2) + '</small></button>'; }
function renderDays() { $('days').innerHTML = Array.from({length: S.info.daysAhead}, (_, i) => addDays(S.info.today, i)).map(d => dayBtn(d, S.date)).join(''); }
function closeOf(d) { const i = S.info; return (i.weekendDays || []).indexOf(parse(d).getDay()) >= 0 ? i.closeWk : i.close; }
function maxLen(s, blocks) { const close = closeOf(S.date), dur = S.info.durations; if (S.date === S.info.today && s <= nowMin()) return 0; let end = Math.min(close, s + dur[dur.length - 1]); for (const b of blocks) { if (b.start + b.duration > s && b.start < end) end = b.start <= s ? s : Math.min(end, b.start); } return end - s; }
function okDurs(s) { const m = maxLen(s, S.days[S.date] || []); return S.info.durations.filter(d => d <= m); }
function renderDay() {
const blocks = S.days[S.date]; if (!blocks) return;
const {open, step, durations} = S.info, close = closeOf(S.date);
let html = '', any = false;
for (let s = open; s + durations[0] <= close; s += step) { const ok = okDurs(s), free = ok.length > 0; if (free) any = true;
html += '<button type="button" class="slot" data-s="' + s + '"' + (free ? '' : ' disabled') + '><b>' + fmtTime(s) + '</b><small' + (free ? ' class="max"' : '') + '>' + (free ? esc(t('upTo')) + ' ' + ok[ok.length - 1] + ' ' + t('min') : esc(t('taken'))) + '</small></button>'; }
$('slots').innerHTML = (any ? '' : '<div class="empty" style="grid-column:1/-1">' + esc(t('noTimes')) + '</div>') + html;
$('busy').innerHTML = blocks.length ? blocks.map(b => '<li class="item"><div class="row"><span class="time">' + range(b.start, b.duration) + '</span><span class="tag' + (b.kind === 'perm' ? ' perm' : '') + '">' + esc(b.kind === 'perm' ? t('weekly') : t('booked')) + '</span><span class="muted">' + esc(t(b.type || 'beach')) + '</span></div></li>').join('') : '<li class="empty">' + esc(t('noBookings')) + '</li>';
}
function renderSheet() {
const ok = okDurs(S.pick); if (ok.indexOf(S.dur) < 0) S.dur = ok[0] || 60;
$('bookWhen').textContent = fmtDate(S.date) + ' · ' + range(S.pick, S.dur);
$('bTypes').innerHTML = Object.keys(S.info.types).map(k => '<button type="button" class="type" data-k="' + k + '" aria-pressed="' + (k === S.type) + '"><small>' + esc(t(k)) + '</small><b>' + price(k) + '</b></button>').join('');
$('bDurs').innerHTML = ok.map(m => '<button type="button" class="chip" data-m="' + m + '" aria-pressed="' + (m === S.dur) + '">' + m + ' ' + t('min') + '</button>').join('');
}
function openBook(s) {
S.pick = s; $('bookMsg').textContent = ''; $('bookFormWrap').hidden = false; $('bookDone').hidden = true;
try { const me = JSON.parse(ls.get('courtMe') || '{}'); if (me.name && !$('bName').value) { $('bName').value = me.name; $('bPhone').value = me.phone || ''; } } catch (e) {}
renderSheet(); $('bookVeil').hidden = false;
}
async function submitBook(ev) {
ev.preventDefault();
const f = {date: S.date, start: S.pick, duration: S.dur, type: S.type, name: $('bName').value, phone: $('bPhone').value, players: $('bPlayers').value};
$('bookSave').disabled = true; $('bookMsg').textContent = '';
try {
const r = await api('book', f);
ls.set('courtMe', JSON.stringify({name: f.name, phone: f.phone}));
const keys = myKeys(); keys.push({id: r.id, token: r.token}); ls.set('courtMine', JSON.stringify(keys.slice(-30)));
S.mine.push({id: r.id, date: f.date, start: f.start, duration: f.duration, type: f.type, status: 'active', mins: 99999});
S.days[f.date] = r.blocks;
$('doneWhen').textContent = fmtDate(f.date) + ' · ' + range(f.start, f.duration) + ' · ' + t(f.type);
$('bookFormWrap').hidden = true; $('bookDone').hidden = false;
renderDay(); renderMine(); loadMine();
} catch (e) { $('bookMsg').textContent = errText(e); if (/E_TAKEN|E_PAST/.test(String(e.message))) refresh(); }
finally { $('bookSave').disabled = false; }
}
function myKeys() { try { return JSON.parse(ls.get('courtMine') || '[]'); } catch (e) { return []; } }
async function loadMine() { const k = myKeys(); if (!k.length) { S.mine = []; renderMine(); return; } try { S.mine = await api('myBookings', k); renderMine(); } catch (e) {} }
function renderMine() {
const list = S.mine.filter(b => b.status === 'active' || Number(b.fee) > 0);
$('mineSec').hidden = !list.length;
$('mineList').innerHTML = list.map(b => '<li class="item"><div class="row"><span class="time">' + esc(fmtDate(b.date)) + ' · ' + range(b.start, b.duration) + '</span><span class="muted">' + esc(t(b.type)) + '</span>' + (b.status !== 'active' ? '<span class="tag off">' + esc(t('cancelledTag')) + (Number(b.fee) > 0 ? ' · ' + esc(t('feeTag')(b.fee)) : '') + '</span>' : '') + '</div>' + (b.status === 'active' ? '<div class="row"><button class="btn warn" data-mine="' + esc(b.id) + '">' + esc(t('cancelMine')) + '</button></div>' : '') + '</li>').join('');
}
async function cancelMine(btn) {
const b = S.mine.find(x => x.id === btn.dataset.mine); if (!b) return;
const late = b.mins - Math.floor((Date.now() - S.t0) / 60000) < 180;
if (!armed(btn, t('cancelMine'), late ? t('lateWarn')(S.info.lateFee) : t('sure'))) return;
btn.disabled = true;
try { const k = myKeys().find(x => x.id === b.id); const r = await api('cancelMine', b.id, k && k.token); toast(Number(r.fee) > 0 ? t('myFee')(r.fee) : t('myCancelled')); await Promise.all([loadMine(), refresh()]); }
catch (e) { toast(errText(e)); btn.disabled = false; }
}
async function refresh() {
try { const r = await api('getWeek'); boot(r); ls.set('courtWeek', JSON.stringify(r)); } catch (e) { if (!S.info) $('slots').innerHTML = '<div class="empty" style="grid-column:1/-1">' + esc(t('E').NET) + '</div>'; }
}
function boot(B) {
const first = !S.info;
S.info = B.info; S.days = B.days; S.now0 = B.nowMin; S.t0 = Date.now();
if (!S.date || S.days[S.date] === undefined) S.date = S.info.today;
$('app').classList.remove('loading');
if (first) applyLang(); else { renderDays(); renderDay(); renderMine(); }
}
