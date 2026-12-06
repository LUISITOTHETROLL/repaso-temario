/* Repaso del temario — PWA sin backend. Todo el progreso vive en localStorage. */
(() => {
const KEY = 'repaso.v1';
const VAPID_PUBLIC = 'BPkFdX-X9ty0IKIOz397OOPWbzzv7e6Q4OaR6CsOvx8y0cgwg_4ikDMhh7Ury3gFsCawBgrhcns8nIwelpPD56s';
const $ = s => document.querySelector(s);
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return ymd(d); };

let DATA, BY_ID = {}, S;

/* ---------------------------------------------------------------- estado */
function defaults() {
  // cal: added = día en que confirmó que lo añadió al calendario; ask = si seguir preguntando; last = último día que se le preguntó
  return { cfg: { per: 5, perNorma: {}, hl: true, hour: 19 }, seen: {}, today: null, streak: { last: null, n: 0 }, tipDismissed: false,
    cal: { added: null, ask: true, last: null } };
}
function load() {
  try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && o.cfg) return Object.assign(defaults(), o, { cfg: Object.assign(defaults().cfg, o.cfg) }); } catch (e) {}
  return defaults();
}
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const perFor = key => { const v = S.cfg.perNorma[key]; return v === undefined ? S.cfg.per : v; };

/* ----------------------------------------------------------- selección */
function pool(key) { return DATA.arts.filter(a => a.k === key); }
function priority(a) {
  const s = S.seen[a.id];
  if (!s) return Math.random();                                    // sin ver: primero y al azar
  const days = (Date.now() - new Date(s.d + 'T12:00:00')) / 864e5;
  return 1 + Math.random() * 0.2 + 1 / (1 + days) - (s.hard ? 0.9 : 0); // vistos: los más antiguos; los difíciles vuelven antes
}
function pick(key, n, exclude) {
  return pool(key).filter(a => !exclude.has(a.id))
    .map(a => [priority(a), a.id]).sort((x, y) => x[0] - y[0]).slice(0, n).map(x => x[1]);
}
function newDay() {
  const ids = [], ex = new Set();
  for (const key of DATA.order) { const n = perFor(key); if (n > 0) for (const id of pick(key, n, ex)) { ids.push(id); ex.add(id); } }
  S.today = { date: today(), ids, pos: 0, hard: [] };
  save();
}
function ensureToday() {
  if (!S.today || S.today.date !== today()) newDay();
}
function addExtra(n) {
  const ex = new Set(S.today.ids), add = [];
  for (const key of DATA.order) if (perFor(key) > 0) for (const id of pick(key, n, ex)) { add.push(id); ex.add(id); }
  S.today.ids.push(...add); save();
}

/* -------------------------------------------------------------- vistas */
const fmtNum = n => 'Artículo ' + n.replace(/(bis|ter|quater)$/, ' $1');
function para(p) {
  return `<p class="i${p[0]}">` + esc(p[1]).replace(/\[([PSR]):([^\]]*)\]/g, (m, c, t) => `<span class="${c}">${t}</span>`) + '</p>';
}
function render() {
  ensureToday();
  const t = S.today, total = t.ids.length, view = $('#view'), act = $('#actions');
  $('#bar').style.width = total ? (100 * t.pos / total) + '%' : '0';
  $('#count').textContent = total ? `${Math.min(t.pos, total)}/${total}` : '';
  banner();
  if (!total) { act.hidden = true; view.innerHTML = '<div class="card center"><h2>Sin normas activas</h2><p>Activa alguna norma en ajustes ⚙︎.</p></div>'; return; }
  if (t.pos >= total) return renderDone();
  if (t.pos === 0 && !t.started) return renderIntro();

  const a = BY_ID[t.ids[t.pos]], law = DATA.laws[a.k];
  const sameLaw = t.ids.filter(id => BY_ID[id].k === a.k), idxLaw = sameLaw.indexOf(a.id) + 1;
  view.innerHTML = `
    <div class="card">
      <div class="chips"><span class="chip">${esc(law.short)}</span><span class="chip soft">Tema ${a.tema}</span><span class="chip soft">${idxLaw}/${sameLaw.length}</span>${S.seen[a.id] && S.seen[a.id].hard ? '<span class="chip soft">⭐ difícil</span>' : ''}</div>
      ${a.c ? `<p class="ctx">${esc(a.c)}</p>` : ''}
      <h1 class="art">${esc(fmtNum(a.num))}${a.t ? '. ' + esc(a.t) : ''}</h1>
      ${a.l ? `<p class="lab">${esc(a.l)}</p>` : ''}
      <div class="tools"><label><input type="checkbox" id="chkHL" ${S.cfg.hl ? 'checked' : ''}> Subrayado</label><span>${esc(law.full.split(',')[0])}</span></div>
      <div class="txt ${S.cfg.hl ? 'hl' : ''}">${a.p.map(para).join('')}</div>
    </div>`;
  $('#chkHL').onchange = e => { S.cfg.hl = e.target.checked; save(); $('.txt').classList.toggle('hl', S.cfg.hl); };
  act.hidden = false; $('#btnBack').disabled = t.pos === 0; $('#btnBack').style.opacity = t.pos === 0 ? .4 : 1;
  window.scrollTo(0, 0);
}
function renderIntro() {
  const t = S.today, by = {};
  t.ids.forEach(id => by[BY_ID[id].k] = (by[BY_ID[id].k] || 0) + 1);
  $('#actions').hidden = true;
  $('#view').innerHTML = `
    <div class="card center">
      <div class="big-emoji">📚</div>
      <h2>Repaso de hoy</h2>
      <p>${t.ids.length} artículos de ${Object.keys(by).length} normas, solo de lo que entra en el examen.</p>
      <p>${DATA.order.filter(k => by[k]).map(k => `<span class="pill">${esc(DATA.laws[k].short)} · ${by[k]}</span>`).join(' ')}</p>
      <p>${S.streak.n ? `🔥 Racha: ${S.streak.n} día${S.streak.n > 1 ? 's' : ''}` : 'Empieza tu racha hoy.'}</p>
      <div class="btns" style="justify-content:center"><button class="big" id="btnStart">Empezar</button></div>
    </div>`;
  $('#btnStart').onclick = () => { S.today.started = true; save(); render(); };
}
function renderDone() {
  const t = S.today;
  if (!t.finished) {
    t.finished = true;
    if (S.streak.last !== today()) { S.streak.n = (S.streak.last === yesterday() ? S.streak.n : 0) + 1; S.streak.last = today(); }
    save();
  }
  $('#actions').hidden = true;
  $('#bar').style.width = '100%';
  const stats = DATA.order.map(k => {
    const tot = pool(k).length, seen = pool(k).filter(a => S.seen[a.id]).length;
    return `<div class="stat"><span>${esc(DATA.laws[k].short)}</span><i><b style="width:${100 * seen / tot}%"></b></i><span>${seen}/${tot}</span></div>`;
  }).join('');
  const hard = Object.values(S.seen).filter(s => s.hard).length;
  $('#view').innerHTML = `
    <div class="card center">
      <div class="big-emoji">✅</div>
      <h2>¡Hecho por hoy!</h2>
      <p>Vuelve mañana. 🔥 Racha: <b>${S.streak.n}</b> día${S.streak.n === 1 ? '' : 's'}${hard ? ` · ⭐ ${hard} para repasar más` : ''}</p>
      <div class="stats">${stats}</div>
      <div class="btns" style="justify-content:center"><button class="big sec" id="btnMore">5 más de cada norma</button></div>
    </div>`;
  $('#btnMore').onclick = () => { addExtra(5); S.today.finished = false; render(); };
}
function banner() {
  const b = $('#banner'), t = S.today; let msg = '';
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent), standalone = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  if (ios && !standalone && !S.tipDismissed) msg = 'Para instalarla y recibir avisos: Compartir ⬆︎ → «Añadir a pantalla de inicio». <u id="tipX">Cerrar</u>';
  else if (t && t.started && t.pos < t.ids.length && new Date().getHours() >= S.cfg.hour) msg = `Te quedan ${t.ids.length - t.pos} artículos de hoy.`;
  b.hidden = !msg; b.innerHTML = msg;
  const x = $('#tipX'); if (x) x.onclick = () => { S.tipDismissed = true; save(); banner(); };
}

/* ------------------------------------------------------------ acciones */
function mark(hard) {
  const t = S.today, id = t.ids[t.pos];
  const prev = S.seen[id] || { n: 0 };
  S.seen[id] = { d: today(), n: (prev.n || 0) + 1, hard: !!hard };
  t.pos++; save(); render();
}
$('#btnOk').onclick = () => mark(false);
$('#btnHard').onclick = () => mark(true);
$('#btnBack').onclick = () => { if (S.today.pos > 0) { S.today.pos--; save(); render(); } };

/* ------------------------------------------------------------- ajustes */
const urlB64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = (s + p).replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(b), c => c.charCodeAt(0)); };
async function swReg() { return navigator.serviceWorker && (await navigator.serviceWorker.getRegistration()); }

function openSettings() {
  const d = $('#settings');
  d.innerHTML = `<div class="dlg">
    <h3>Cuántos artículos por norma al día</h3>
    <p>Pon 0 para dejar una norma fuera. Por defecto: ${S.cfg.per}.</p>
    ${DATA.order.map(k => `<div class="row"><span>${esc(DATA.laws[k].short)} <small class="pill">${pool(k).length} arts.</small></span><input type="number" min="0" max="20" data-k="${k}" value="${perFor(k)}"></div>`).join('')}
    <div class="btns"><button class="big sec" id="btnRebuild">Aplicar y rehacer el repaso de hoy</button></div>

    <h3>Avisos</h3>
    <p id="pushMsg">Notificación push diaria (hace falta el envío automático de GitHub). En iPhone solo funciona con la app instalada en la pantalla de inicio (iOS 16.4 o superior).</p>
    <div class="btns"><button class="big" id="btnPush">Activar avisos</button><button class="big sec" id="btnTest">Probar aviso</button></div>
    <textarea id="subTxt" readonly hidden></textarea>
    <div class="btns" id="subBtns" hidden><button class="big sec" id="btnCopy">Copiar suscripción</button></div>
    <p>Alternativa sin servidor: un evento diario en tu calendario.</p>
    <p>${S.cal.added ? '✅ Marcaste el recordatorio como añadido el ' + S.cal.added + '.' : 'Aún no has confirmado el recordatorio en el calendario.'}</p>
    <div class="row"><span>Hora del recordatorio</span><input type="number" min="0" max="23" id="hour" value="${S.cfg.hour}"></div>
    <div class="btns"><button class="big sec" id="btnIcs">Descargar recordatorio (.ics)</button><button class="big sec" id="btnCalAsk">Volver a preguntarme</button></div>

    <h3>Copia de seguridad</h3>
    <p>Tu progreso se guarda solo en este dispositivo.</p>
    <div class="btns"><button class="big sec" id="btnExp">Copiar progreso</button><button class="big sec" id="btnImp">Restaurar</button><button class="big sec" id="btnReset">Borrar todo</button></div>
    <div class="btns"><button class="big" id="btnClose" style="width:100%">Cerrar</button></div>
  </div>`;
  d.showModal();
  $('#btnClose').onclick = () => d.close();
  d.querySelectorAll('input[data-k]').forEach(i => i.onchange = () => { S.cfg.perNorma[i.dataset.k] = Math.max(0, Math.min(20, +i.value || 0)); save(); });
  $('#hour').onchange = e => { S.cfg.hour = Math.max(0, Math.min(23, +e.target.value || 0)); save(); };
  $('#btnRebuild').onclick = () => { newDay(); d.close(); render(); };
  $('#btnPush').onclick = enablePush;
  $('#btnTest').onclick = async () => {
    const r = await swReg(); if (!r) return alert('Sin service worker (abre la app desde https).');
    if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return alert('Permiso de notificaciones denegado.');
    r.showNotification('§ Repaso del temario', { body: 'Prueba: así te llegará el aviso diario.', icon: 'icons/icon-192.png', tag: 'repaso-test' });
  };
  $('#btnCopy').onclick = () => { const t = $('#subTxt'); t.select(); navigator.clipboard.writeText(t.value).then(() => alert('Copiado.')); };
  $('#btnIcs').onclick = downloadIcs;
  $('#btnCalAsk').onclick = () => { S.cal = { added: null, ask: true, last: null }; save(); d.close(); askCalendar(); };
  $('#btnExp').onclick = () => navigator.clipboard.writeText(JSON.stringify(S)).then(() => alert('Progreso copiado al portapapeles.'));
  $('#btnImp').onclick = () => {
    const txt = prompt('Pega aquí el progreso copiado:'); if (!txt) return;
    try { const o = JSON.parse(txt); if (!o.cfg || !o.seen) throw 0; S = Object.assign(defaults(), o); save(); d.close(); render(); } catch (e) { alert('No es una copia válida.'); }
  };
  $('#btnReset').onclick = () => { if (confirm('¿Borrar todo el progreso de este dispositivo?')) { localStorage.removeItem(KEY); S = defaults(); d.close(); render(); } };
}
async function enablePush() {
  const msg = $('#pushMsg');
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window))
      throw new Error('Este navegador no permite push. En iPhone instala primero la app: Compartir → Añadir a pantalla de inicio.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Permiso denegado. Actívalo en los ajustes del sistema para esta app.');
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64(VAPID_PUBLIC) });
    $('#subTxt').value = JSON.stringify(sub); $('#subTxt').hidden = false; $('#subBtns').hidden = false;
    msg.textContent = '✅ Avisos activados en este dispositivo. Copia la suscripción de abajo y pásasela a quien configura el envío (va como secreto, no se publica).';
  } catch (e) { msg.textContent = '⚠️ ' + e.message; }
}
function downloadIcs() {
  const now = new Date(), h = pad(S.cfg.hour), first = new Date(now);
  if (now.getHours() >= S.cfg.hour) first.setDate(first.getDate() + 1);   // si la hora de hoy ya pasó, empieza mañana
  const st = `${first.getFullYear()}${pad(first.getMonth() + 1)}${pad(first.getDate())}T${h}0000`;
  const url = location.href.split('#')[0];
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//repaso-temario//ES', 'BEGIN:VEVENT', `UID:repaso-${Date.now()}@temario`,
    `DTSTAMP:${now.toISOString().replace(/[-:]|\.\d{3}/g, '')}`, `DTSTART:${st}`, 'DURATION:PT20M', 'RRULE:FREQ=DAILY',
    'SUMMARY:Repasar artículos del temario', `DESCRIPTION:Abre la app de repaso: ${url}`, `URL:${url}`,
    'BEGIN:VALARM', 'TRIGGER:PT0M', 'ACTION:DISPLAY', 'DESCRIPTION:Toca repasar el temario', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'repaso-temario.ics'; a.click();
}
$('#btnMenu').onclick = openSettings;

/* ------------------------------------------- pregunta del recordatorio diario */
// La web NO puede leer tu calendario: no sabe si el .ics está añadido. Solo recuerda lo que tú le dices aquí.
function maybeAskCalendar() {
  const c = S.cal;
  if (c.added || !c.ask || c.last === today()) return;      // ya añadido, «no volver a preguntar», o ya preguntado hoy
  askCalendar();
}
function askCalendar(step2) {
  const d = $('#calAsk');
  if (!step2) {
    d.innerHTML = `<div class="dlg askbox">
      <div class="big-emoji">⏰</div>
      <h3>¿Quieres que se te recuerde repasar cada día?</h3>
      <p>Te añado un evento diario con alarma a tu calendario.</p>
      <div class="row"><span>¿A qué hora?</span><input type="number" min="0" max="23" id="calHour" value="${S.cfg.hour}"></div>
      <div class="btns"><button class="big" id="calYes">Sí, recuérdamelo</button><button class="big sec" id="calNo">No</button></div>
      <label class="chk"><input type="checkbox" id="calAgain" checked> Volver a mostrar este mensaje</label>
    </div>`;
    $('#calYes').onclick = () => {
      S.cfg.hour = Math.max(0, Math.min(23, +$('#calHour').value || 0)); save();
      downloadIcs(); askCalendar(true);
    };
    $('#calNo').onclick = () => { S.cal.ask = $('#calAgain').checked; S.cal.last = today(); save(); d.close(); };
  } else {
    d.innerHTML = `<div class="dlg askbox">
      <div class="big-emoji">📅</div>
      <h3>Ábrelo y acepta «Añadir al calendario»</h3>
      <p>Se ha descargado <b>repaso-temario.ics</b> (aviso diario a las ${pad(S.cfg.hour)}:00). La app no puede ver tu calendario, así que dime tú si ya está.</p>
      <div class="btns"><button class="big" id="calDone">Ya lo añadí</button><button class="big sec" id="calAgain2">Descargar otra vez</button><button class="big sec" id="calLater">Luego</button></div>
    </div>`;
    $('#calDone').onclick = () => { S.cal.added = today(); S.cal.ask = false; save(); d.close(); };
    $('#calAgain2').onclick = downloadIcs;
    $('#calLater').onclick = () => { S.cal.last = today(); save(); d.close(); };
  }
  if (!d.open) d.showModal();
}

/* -------------------------------------------------------------- arranque */
(async function init() {
  S = load();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  try {
    DATA = await (await fetch('data/articulos.json')).json();
  } catch (e) { $('#view').innerHTML = '<div class="card center"><h2>Sin datos</h2><p>No pude cargar los artículos. Abre la app con conexión una vez.</p></div>'; return; }
  DATA.arts.forEach(a => BY_ID[a.id] = a);
  render();
  setTimeout(maybeAskCalendar, 400);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
})();
})();
