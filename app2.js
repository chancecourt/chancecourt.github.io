/* ---------- admin ---------- */
function setAdmin(on) {
$('adminView').hidden = !on; $('publicView').hidden = on;
$('adminBtn').hidden = !on && !ls.get('courtPin'); $('adminBtn').textContent = on ? t('exit') : t('admin');
if (on) { ls.set('courtMode', 'admin'); fillPermForm(); loadAll(); loadPerms(); } else ls.del('courtMode');
}
async function tryLogin(pin, quiet) {
try { await api('adminLogin', pin); S.pin = pin; ls.set('courtPin', pin); $('pinVeil').hidden = true; setAdmin(true); return true; }
catch (e) { if (quiet) ls.del('courtPin'); else $('pinMsg').textContent = errText(e); return false; }
}
async function openAdmin() { if (S.pin) { setAdmin(true); return; } const p = ls.get('courtPin'); if (p && await tryLogin(p, true)) return; $('pinMsg').textContent = ''; $('pinInput').value = ''; $('pinVeil').hidden = false; setTimeout(() => $('pinInput').focus(), 50); }
async function loadAll() {
if (!S.all) $('allList').innerHTML = '<div class="empty">' + esc(t('loading')) + '</div>';
try { S.all = await api('adminAll', S.pin); renderAll(); } catch (e) { toast(errText(e)); }
}
function renderAll() {
if (!S.all || !S.info) return;
const items = S.all.items; let html = '', cur = '';
items.forEach((b, i) => {
if (b.date !== cur) { cur = b.date; html += '<h3 class="dayhead">' + esc(b.date === S.info.today ? t('today') + ' · ' + fmtDate(b.date) : fmtDate(b.date)) + '</h3>'; }
const tag = b.kind === 'perm' ? (b.skipped ? '<span class="tag off">' + esc(t('skippedTag')) + '</span>' : '<span class="tag perm">' + esc(t('weekly')) + '</span>') : '';
const act = b.kind === 'perm' ? (b.skipped ? '<button class="btn ghost" data-act="unskip" data-i="' + i + '">' + esc(t('unskip')) + '</button>' : '<button class="btn warn" data-act="skip" data-i="' + i + '">' + esc(t('skip')) + '</button>') : '<button class="btn warn" data-act="cancel" data-i="' + i + '">' + esc(t('cancel')) + '</button>';
html += '<li class="item"><div class="row"><span class="time">' + range(b.start, b.duration) + '</span>' + tag + '<span class="tag off">' + esc(t(b.type || 'beach')) + ' · ' + price(b.type || 'beach') + '</span></div><div class="row"><b>' + esc(b.name) + '</b><span class="muted" dir="ltr">' + esc(b.phone) + '</span><span class="muted">' + esc(t('playersN')(b.players)) + '</span></div><div class="row">' + act + '<a class="wa" target="_blank" rel="noopener" href="' + esc(waLink(b.phone, waMsg(b, b.date))) + '">' + esc(t('wa')) + '</a></div></li>';
});
$('allList').innerHTML = html || '<li class="empty">' + esc(t('noBookings')) + '</li>';
$('feeList').innerHTML = S.all.fees.length ? S.all.fees.map(f => '<li class="item"><div class="row"><span class="time">' + esc(fmtDate(f.date)) + ' · ' + range(f.start, f.duration) + '</span><span class="tag">' + esc(t('feeTag')(f.fee)) + '</span></div><div class="row"><b>' + esc(f.name) + '</b><span class="muted" dir="ltr">' + esc(f.phone) + '</span><span class="muted">' + esc(t('lateCancel')) + ' ' + esc(f.at) + '</span></div></li>').join('') : '<li class="empty">' + esc(t('noFees')) + '</li>';
}
async function admAction(btn) {
const b = S.all.items[+btn.dataset.i], act = btn.dataset.act;
if (act !== 'unskip' && !armed(btn, act === 'skip' ? t('skip') : t('cancel'))) return;
btn.disabled = true;
let w = null; if (act !== 'unskip') { try { w = window.open('about:blank', '_blank'); } catch (e) {} }
try {
if (act === 'cancel') await api('adminCancel', S.pin, b.id);
if (act === 'skip') await api('adminSkip', S.pin, b.id, b.date);
if (act === 'unskip') await api('adminUnskip', S.pin, b.id, b.date);
if (act !== 'unskip') { const link = waLink(b.phone, waMsg(b, b.date)); if (w) w.location.href = link; else location.href = link; toast(t('cancelledSent')); }
await loadAll(); refresh();
} catch (e) { if (w) w.close(); toast(errText(e)); btn.disabled = false; }
}
function fillPermForm() {
if (!S.info) return;
const {open, step} = S.info, close = Math.max(S.info.close, S.info.closeWk || 0);
const st = $('pStart').value, du = $('pDur').value, ty = $('pType').value, wk = $('pWeeks').value;
$('pType').innerHTML = Object.keys(S.info.types).map(k => '<option value="' + k + '">' + esc(t(k)) + ' · ' + S.info.types[k] + '</option>').join('');
$('pWd').innerHTML = t('days').map((d, i) => '<button type="button" class="chip" data-w="' + i + '" aria-pressed="' + (S.permWd.indexOf(i) >= 0) + '">' + esc(d) + '</button>').join('');
let o = ''; for (let s = open; s + 60 <= close; s += step) o += '<option value="' + s + '">' + fmtTime(s) + '</option>'; $('pStart').innerHTML = o;
$('pDur').innerHTML = S.info.durations.map(m => '<option value="' + m + '">' + m + ' ' + t('min') + '</option>').join('');
$('pWeeks').innerHTML = [1, 2, 3, 4, 6, 8, 12].map(n => '<option value="' + n + '">' + esc(t('wk')(n)) + '</option>').join('') + '<option value="0">' + esc(t('open')) + '</option>';
if (ty) $('pType').value = ty; if (st) $('pStart').value = st; if (du) $('pDur').value = du; if (wk) $('pWeeks').value = wk;
if (!$('pFrom').value) $('pFrom').value = S.info.today;
}
async function loadPerms() {
try { const list = await api('adminPerms', S.pin); S.perms = list;
$('permList').innerHTML = list.length ? list.map((p, i) => '<li class="item"><div class="row"><span class="time">' + esc(t('every') + ' ' + t('days')[p.weekday]) + ' · ' + range(p.start, p.duration) + '</span><span class="tag off">' + esc(t(p.type)) + '</span></div><div class="row"><b>' + esc(p.name) + '</b><span class="muted" dir="ltr">' + esc(p.phone) + '</span></div><div class="muted">' + esc(t('since') + ' ' + p.from + ' ' + (p.to ? t('until') + ' ' + p.to : '(' + t('open') + ')')) + '</div><div class="row"><button class="btn warn" data-end="' + i + '">' + esc(t('endPerm')) + '</button></div></li>').join('') : '<li class="empty">' + esc(t('noPerm')) + '</li>';
} catch (e) { toast(errText(e)); }
}
async function submitPerm(ev) {
ev.preventDefault();
const f = {name: $('pName').value, phone: $('pPhone').value, players: $('pPlayers').value, type: $('pType').value, weekdays: S.permWd, start: $('pStart').value, duration: $('pDur').value, from: $('pFrom').value, weeks: $('pWeeks').value};
$('permSave').disabled = true; $('permMsg').textContent = '';
try { await api('adminAddPerm', S.pin, f); $('pName').value = ''; $('pPhone').value = ''; S.permWd = []; fillPermForm(); toast('✓'); loadPerms(); loadAll(); refresh(); }
catch (e) { $('permMsg').textContent = errText(e); } finally { $('permSave').disabled = false; }
}
async function endPerm(btn) {
if (!armed(btn, t('endPerm'))) return; btn.disabled = true;
try { await api('adminEndPerm', S.pin, S.perms[+btn.dataset.end].id); loadPerms(); loadAll(); refresh(); } catch (e) { toast(errText(e)); btn.disabled = false; }
}
function setTab(tab) { S.tab = tab; ['all', 'perm', 'fees'].forEach(x => { $('tab_' + x).setAttribute('aria-pressed', x === tab); $('pane_' + x).hidden = x !== tab; }); }
/* ---------- wiring ---------- */
$('langBtn').onclick = () => { lang = lang === 'ar' ? 'en' : 'ar'; ls.set('courtLang', lang); applyLang(); };
$('adminBtn').onclick = () => { if (S.pin && !$('adminView').hidden) { setAdmin(false); return; } openAdmin(); };
let taps = 0, tapT = 0;
$('logo').onclick = () => { const n = Date.now(); taps = n - tapT < 700 ? taps + 1 : 1; tapT = n; if (taps >= 5) { taps = 0; openAdmin(); } };
$('pinClose').onclick = () => { $('pinVeil').hidden = true; };
$('pinForm').onsubmit = async ev => { ev.preventDefault(); $('pinSave').disabled = true; await tryLogin($('pinInput').value, false); $('pinSave').disabled = false; };
$('days').onclick = e => { const b = e.target.closest('.day'); if (!b) return; S.date = b.dataset.d; renderDays(); renderDay(); };
$('slots').onclick = e => { const b = e.target.closest('.slot'); if (b && !b.disabled) openBook(+b.dataset.s); };
$('bTypes').onclick = e => { const b = e.target.closest('.type'); if (!b) return; S.type = b.dataset.k; renderSheet(); };
$('bDurs').onclick = e => { const b = e.target.closest('.chip'); if (!b) return; S.dur = +b.dataset.m; renderSheet(); };
$('bookForm').onsubmit = submitBook;
$('bookClose').onclick = () => { $('bookVeil').hidden = true; };
$('doneClose').onclick = () => { $('bookVeil').hidden = true; };
$('bookVeil').onclick = e => { if (e.target === $('bookVeil')) $('bookVeil').hidden = true; };
$('mineList').onclick = e => { const b = e.target.closest('button[data-mine]'); if (b) cancelMine(b); };
$('allList').onclick = e => { const b = e.target.closest('button[data-act]'); if (b) admAction(b); };
$('permList').onclick = e => { const b = e.target.closest('button[data-end]'); if (b) endPerm(b); };
$('pWd').onclick = e => { const b = e.target.closest('[data-w]'); if (!b) return; const w = +b.dataset.w, i = S.permWd.indexOf(w); if (i >= 0) S.permWd.splice(i, 1); else S.permWd.push(w); b.setAttribute('aria-pressed', i < 0); };
$('permForm').onsubmit = submitPerm;
['all', 'perm', 'fees'].forEach(x => { $('tab_' + x).onclick = () => setTab(x); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { $('bookVeil').hidden = true; $('pinVeil').hidden = true; } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - S.t0 > 60000) { refresh(); if (S.pin && !$('adminView').hidden) loadAll(); } });
(function start() {
applyLangStatic();
try { const c = JSON.parse(ls.get('courtWeek') || 'null'); if (c && c.info) { const today = iso(new Date()); if (c.info.today === today) boot(c); } } catch (e) {}
const p = ls.get('courtPin');
if (p) { $('adminBtn').hidden = false; if (ls.get('courtMode') === 'admin') { S.pin = p; setAdmin(true); api('adminLogin', p).catch(() => { S.pin = null; ls.del('courtPin'); setAdmin(false); }); } }
refresh(); loadMine();
})();
function applyLangStatic() { document.documentElement.lang = lang; document.documentElement.dir = t('dir'); document.querySelectorAll('[data-t]').forEach(el => { el.textContent = t(el.dataset.t); }); $('langBtn').textContent = t('other'); }

if (!S.info) $('slots').innerHTML = '<div class="empty" style="grid-column:1/-1"><span class="spin"></span>' + esc(t('loading')) + '</div>';

if(!S.info){try{const c=JSON.parse(ls.get('courtWeek')||'null'),td=iso(new Date()),nd=new Date();if(c&&c.days){Object.keys(c.days).forEach(k=>{if(k<td)delete c.days[k];});if(c.days[td]){c.info.today=td;c.nowMin=nd.getHours()*60+nd.getMinutes();boot(c);}}}catch(e){}}new MutationObserver(()=>{if(!$('bookDone').hidden)$('bookVeil').firstElementChild.scrollTop=0;}).observe($('bookDone'),{attributes:true});

function renderDay(){const blocks=S.days[S.date];if(!blocks)return;const{open,step,durations}=S.info,close=closeOf(S.date),past=S.date===S.info.today?nowMin():-1;let html='',any=false;for(let s=open;s+durations[0]<=close;s+=step){if(s<=past)continue;const ok=okDurs(s),free=ok.length>0;if(free)any=true;html+='<button type="button" class="slot" data-s="'+s+'"'+(free?'':' disabled')+'><b>'+fmtTime(s)+'</b><small'+(free?' class="max"':'')+'>'+(free?esc(t('upTo'))+' '+ok[ok.length-1]+' '+t('min'):esc(t('taken')))+'</small></button>';}$('slots').innerHTML=(any?'':'<div class="empty" style="grid-column:1/-1">'+esc(t('noTimes'))+'</div>')+html;$('busy').innerHTML=blocks.length?blocks.map(b=>'<li class="item"><div class="row"><span class="time">'+range(b.start,b.duration)+'</span><span class="tag'+(b.kind==='perm'?' perm':'')+'">'+esc(b.kind==='perm'?t('weekly'):t('booked'))+'</span><span class="muted">'+esc(t(b.type||'beach'))+'</span></div></li>').join(''):'<li class="empty">'+esc(t('noBookings'))+'</li>';}
function renderMine(){const el=Math.floor((Date.now()-S.t0)/60000),list=S.mine.filter(b=>b.status==='active'?b.mins-el>0:Number(b.fee)>0);$('mineSec').hidden=!list.length;$('mineList').innerHTML=list.map(b=>'<li class="item"><div class="row"><span class="time">'+esc(fmtDate(b.date))+' · '+range(b.start,b.duration)+'</span><span class="muted">'+esc(t(b.type))+'</span>'+(b.status!=='active'?'<span class="tag off">'+esc(t('cancelledTag'))+(Number(b.fee)>0?' · '+esc(t('feeTag')(b.fee)):'')+'</span>':'')+'</div>'+(b.status==='active'?'<div class="row"><button class="btn warn" data-mine="'+esc(b.id)+'">'+esc(t('cancelMine'))+'</button></div>':'')+'</li>').join('');}

T.en.short='Under 1 hour';T.ar.short=String.fromCharCode(0x623,0x642,0x644,32,0x645,0x646,32,0x633,0x627,0x639,0x629);
(function(){const r=renderDay;renderDay=function(){r();const bl=S.days[S.date]||[];document.querySelectorAll('#slots .slot[disabled]').forEach(b=>{const s=+b.dataset.s;if(!bl.some(x=>s>=x.start&&s<x.start+x.duration)){const m=b.querySelector('small');if(m)m.textContent=t('short');}});};})();
try{if(S.days&&S.date&&S.days[S.date])renderDay();}catch(e){}

function chkAdm(){if(location.hash==='#admin'){history.replaceState(null,'',location.pathname+location.search);openAdmin();}}window.addEventListener('hashchange',chkAdm);setTimeout(chkAdm,0);
$('logo').style.touchAction='manipulation';$('logo').onclick=()=>{const n=Date.now();taps=n-tapT<1500?taps+1:1;tapT=n;if(taps>=5){taps=0;openAdmin();}};
