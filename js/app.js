/* =========================================================
   Dashboard ServiceDesk · Onnet — lógica de interfaz
   Depende de js/data.js (datos de ejemplo).
   ========================================================= */

/* ---------- Modo pantalla (TV de pared): se abre con ?tv=1 ----------
   Solo lectura: letra grande, 4 indicadores, filas compactas, sin modales ni botones. */
const TV = new URLSearchParams(location.search).has('tv');
if (TV) document.body.classList.add('tv');

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const icon = (name, size = 20, color = '', extra = '') =>
  `<svg class="ic" width="${size}" height="${size}" ${color ? `style="color:${color}"` : ''} aria-hidden="true" ${extra}><use href="#i-${name}"></use></svg>`;
const pad = n => String(n).padStart(2, '0');
const mmss = ms => { const neg = ms < 0; ms = Math.abs(ms); const s = Math.floor(ms / 1000); return (neg ? '-' : '') + Math.floor(s / 60) + ':' + pad(s % 60); };
const hhmm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const ddmm = d => pad(d.getDate()) + '/' + pad(d.getMonth() + 1);
const timeStr = d => hhmm(d) + ':' + pad(d.getSeconds());
/* "Desde": solo la hora si es de hoy; si no, día/mes y hora */
const sinceTxt = ts => { const d = new Date(ts); return (d.toDateString() === new Date().toDateString() ? '' : ddmm(d) + ' ') + hhmm(d); };
/* Fecha completa (historial): dd/mm/aaaa hh:mm */
const fullTxt = ts => { const d = new Date(ts); return ddmm(d) + '/' + d.getFullYear() + ' ' + hhmm(d); };
const byId = id => TICKETS.find(t => t.id === id);
/* Texto escrito por el usuario dentro de HTML */
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const elapsed = t => Date.now() - t.start;
const remaining = t => t.sla * MIN - elapsed(t);
/* Color del tiempo restante: verde > 50% del SLA, naranjo 25–50%, rojo < 25% o vencido */
const timeColor = t => { const r = remaining(t) / (t.sla * MIN); return r < .25 ? 'var(--error-600)' : r < .5 ? 'var(--warning-600)' : 'var(--success-700)'; };
const isUnassigned = t => t.q === 'wait' && t.st === 'espera';
/* Fuera de SLA: lo marca la API (q='out') o un asignado cuyo tiempo restante llegó a cero */
const isOut = t => t.q === 'out' || (t.q === 'asg' && remaining(t) < 0);
/* Cualquier ticket abierto que pasó su SLA (asignado o todavía en espera): su tarjeta se pinta roja en su propia bandeja */
const isLate = t => isOut(t) || (isUnassigned(t) && remaining(t) < 0);
/* Reaperturas reiteradas: desde 3 se avisa en el ticket */
const REOPEN_ALERT = 3;
const manyReopens = t => (t.reopenCount || 0) >= REOPEN_ALERT;
const appsDown = () => state.apps.list.filter(a => !a.up);
const callWaitingOn = t => t.call === 'waiting' && state.callWaiting;
/* Hay una llamada esperando en algún ticket sin asignar */
const callWaitingNow = () => state.callWaiting && TICKETS.some(t => t.call === 'waiting');
/* Datos atrasados: si no llega una actualización en 30 s, la pantalla lo dice (no muestra datos viejos como si fueran actuales) */
const STALE_MS = 30000;
const isStale = () => Date.now() - state.lastUpdate > STALE_MS;

/* ---------- Indicadores de tickets (danger: se pinta en rojo cuando es > 0) ---------- */
const KPIS = [
  { k: 'tpa', l: 'Promedio de asignación', i: 'clock', c: 'var(--blue-support-500)', v: '4:30', d: 'Tiempo medio entre el ingreso del ticket y su asignación a un especialista (automática o manual), en la jornada.', f: t => t.q === 'asg' },
  { k: 'ing', l: 'Tickets ingresados hoy', i: 'history', c: 'var(--blue-support-500)', v: '20', d: 'Total de tickets que entraron hoy por cualquier canal.', f: t => t.q !== 'hist' && t.q !== 'off' },
  { k: 'asg', l: 'Tickets asignados', i: 'user', c: 'var(--corporate-700)', v: '19', d: 'Tickets con especialista asignado. Distingue asignación por API y manual.', f: t => t.q === 'asg' || t.q === 'out' },
  { k: 'res', l: 'Tickets resueltos', i: 'file', c: 'var(--text-success)', v: '20', d: 'Tickets marcados como resueltos hoy.', f: t => t.q === 'hist' },
  { k: 'sla', l: 'Tickets dentro de SLA', i: 'check-circle', c: 'var(--text-success)', v: '6', d: 'Tickets atendidos antes de que venza su SLA.', f: t => t.q === 'asg' && !isOut(t) },
  { k: 'esc', l: 'Tickets escalados', i: 'share', c: 'var(--support-600)', v: '0', d: 'Tickets derivados a otro nivel de soporte.', f: () => false },
  { k: 'esp', l: 'En espera de asignar', i: 'timer', c: 'var(--text-warning)', v: () => TICKETS.filter(isUnassigned).length, d: 'Tickets que aún no tienen especialista.', f: isUnassigned, warn: callWaitingNow },
  { k: 'pce', l: 'Pendientes cambio de estado', i: 'alert', c: 'var(--warning-600)', v: () => TICKETS.filter(t => t.pendingChange).length, d: 'Tickets asignados cuyo estado no se ha actualizado en el plazo esperado.', f: t => t.pendingChange, warn: () => TICKETS.some(t => t.pendingChange) },
  { k: 'fsla', l: 'Fuera de SLA', i: 'alert-c', c: 'var(--text-error)', v: () => TICKETS.filter(isLate).length, d: 'Tickets que superaron su SLA y siguen abiertos.', f: isLate, danger: true },
];
const val = x => typeof x.v === 'function' ? x.v() : x.v;

/* =========================================================
   BANNERS
   ========================================================= */
function renderBanners() {
  const b = [];
  if (isStale()) b.push(`<div class="banner red" role="alert">${icon('alert-c', 22)}<span class="grow"><b>Sin datos desde las ${hhmm(new Date(state.lastUpdate))}:${pad(new Date(state.lastUpdate).getSeconds())}.</b> La información en pantalla puede estar desactualizada: revisar la conexión del dashboard.</span></div>`);
  const down = state.steps.filter(s => !s.up);
  if (down.length) b.push(`<div class="banner red" role="alert">${icon('alert-c', 22)}<span class="grow"><b>Automatización interrumpida:</b> ${down.map(s => s.name).join(', ')} ${down.length > 1 ? 'están caídos' : 'está caído'}. Los tickets nuevos no se asignan automáticamente.</span>${state.manual ? '' : `<button onclick="openOp('manual')">Activar modo manual</button>`}<button onclick="openIssue('auto')">Ver qué hacer</button></div>`);
  if (state.manual) b.push(`<div class="banner amber" role="status">${icon('hand', 22)}<span class="grow"><b>Modo manual activo.</b> La asignación automática está detenida: los tickets se asignan desde este dashboard.</span><button onclick="openOp('manual')">Ver o desactivar</button></div>`);
  if (!state.ivr.line800.up) b.push(`<div class="banner red" role="alert">${icon('phone-missed', 22)}<span class="grow"><b>Línea 800 caída:</b> no están entrando llamadas de los técnicos.</span><button onclick="openIssue('ivr')">Ver detalle</button></div>`);
  else if (!state.ivr.auto.up) b.push(`<div class="banner amber" role="status">${icon('dialpad', 22)}<span class="grow"><b>IVR caído, llamadas por línea directa:</b> no pasan por el automatismo y se atienden en MicroSIP.</span><button onclick="openIssue('ivr')">Ver detalle</button></div>`);
  const [lMain, lBk] = state.links;
  if (!lMain.up && !lBk.up) b.push(`<div class="banner red" role="alert">${icon('network', 22)}<span class="grow"><b>Enlaces caídos:</b> ${lMain.name} y ${lBk.name} sin conexión. No hay conectividad con la central.</span><button onclick="openIssue('links')">Ver qué hacer</button></div>`);
  else if (!lMain.up) b.push(`<div class="banner amber" role="status">${icon('network', 22)}<span class="grow"><b>Enlace principal (${lMain.name}) caído:</b> operando por el respaldo (${lBk.name}).</span><button onclick="openIssue('links')">Ver qué hacer</button></div>`);
  else if (!lBk.up) b.push(`<div class="banner amber" role="status">${icon('network', 22)}<span class="grow"><b>Enlace de respaldo (${lBk.name}) caído:</b> el servicio funciona por ${lMain.name}, sin respaldo.</span><button onclick="openIssue('links')">Ver qué hacer</button></div>`);
  if (appsDown().length) b.push(`<div class="banner red" role="alert">${icon('monitor', 22)}<span class="grow"><b>Falla en aplicaciones:</b> ${appsDown().map(a => a.n).join(', ')} sin respuesta.</span><button onclick="openIssue('apps')">Ver qué hacer</button></div>`);
  /* Solo se reescriben si cambian: así los lectores de pantalla no re-anuncian cada alerta */
  const html = b.join('');
  if (html !== lastBanners) { $('#banners').innerHTML = html; lastBanners = html; }
}
let lastBanners = null;

/* =========================================================
   ESTADO DEL SERVICIO
   Checklist con luz verde/roja (automatización, IVR, aplicaciones)
   + contexto (modo manual).
   ========================================================= */
const respTag = r => `<span class="resp resp-${r.toLowerCase()}">${r}</span>`;

/* Un ítem por cosa monitoreada. resp = a quién corresponde la falla */
function statusItems() {
  const down = state.steps.filter(s => !s.up);
  const n = state.steps.length;
  return [
    { k: 'auto', name: 'Automatización', icon: 'flow', ok: !down.length, okTxt: 'Operativa', downTxt: 'Interrumpida',
      sub: down.length ? 'Falla en ' + down.map(s => s.short).join(', ') : `${n}/${n} pasos operativos`,
      resp: [...new Set(down.map(s => s.resp))] },
    { k: 'ivr', ...ivrStatus() },
    { k: 'links', ...linksStatus() },
    { k: 'apps', name: 'Aplicaciones', icon: 'monitor', ok: !appsDown().length, okTxt: 'Operativas', downTxt: 'Con falla',
      resp: [...new Set(appsDown().map(a => a.resp))] },
  ].map(i => ({ level: i.ok ? 'ok' : 'down', stateTxt: i.ok ? i.okTxt : i.downTxt, ...i }));
}

/* IVR: línea 800 caída = no entran llamadas (down); IVR caído = entran por línea directa (warn) */
function ivrStatus() {
  const { line800, auto } = state.ivr;
  const level = !line800.up ? 'down' : !auto.up ? 'warn' : 'ok';
  return { name: 'IVR', icon: 'dialpad', ok: level === 'ok', level,
    stateTxt: !line800.up ? 'Línea 800 caída' : !auto.up ? 'Por línea directa' : 'Operativo',
    resp: [...new Set([line800, auto].filter(x => !x.up).map(x => x.resp))] };
}

/* Enlaces: si cae uno de los dos el servicio sigue (nivel warn); si caen ambos, cae (down) */
function linksStatus() {
  const [main, bk] = state.links;
  const level = !main.up && !bk.up ? 'down' : (!main.up || !bk.up) ? 'warn' : 'ok';
  const stateTxt = level === 'down' ? 'Caídos' : !main.up ? 'Por respaldo ' + bk.name : !bk.up ? 'Sin respaldo' : 'Operativos';
  return { name: 'Enlaces', icon: 'network', ok: level === 'ok', level, stateTxt,
    resp: [...new Set(state.links.filter(l => !l.up).map(l => l.resp))] };
}

function renderStatus() {
  /* Selector de asignación: muestra las dos opciones y cuál está activa. Cualquiera de las dos abre el modal,
     que confirma el cambio (o muestra el estado y los cambios de hoy si se pulsa la activa). */
  const m = state.manual, opt = (on, ic, l) => `<button role="radio" aria-checked="${on}" class="${on ? 'on' : ''}" onclick="openOp('manual')">${icon(ic, 16)}${l}</button>`;
  $('#ctx').innerHTML = `<div class="asg-seg ${m ? 'manual' : ''}" role="radiogroup" aria-label="Tipo de asignación">${opt(!m, 'bot', 'Asignación automática')}${opt(m, 'hand', 'Asignación manual')}</div>`;
  $('#status').innerHTML = statusHtml();
}
function statusHtml(extra = '') {
  return `
    <div class="card-h"><h2>${icon('server', 22, 'var(--icon-secondary)')}Estado del servicio</h2>${extra}<span class="snd-slot">${alarmCtl()}</span></div>
    <div class="checks">${statusItems().map(i => `
      <button class="check ${i.level}" onclick="openIssue('${i.k}')" aria-label="${i.name}: ${i.stateTxt}${i.ok ? '' : '. Responsable: ' + i.resp.join(' y ')}">
        <span class="light" aria-hidden="true"></span>
        <b class="ck-name">${i.name}</b>
        <span class="ck-state">${i.stateTxt}</span>
        ${i.ok ? '' : `<span class="ck-resp">${i.resp.map(respTag).join('')}</span>`}
      </button>`).join('')}
    </div>`;
}

/* ---------- Alerta sonora: falla en el Estado del servicio ----------
   Cuando un componente cae (luz roja), suena una alarma sin pausas mientras siga caído, el ítem parpadea
   y toda la pantalla parpadea con un marco rojo. "Silenciar alerta" apaga el sonido y el parpadeo
   (el ítem queda rojo fijo) hasta que caiga otro componente.
   El sonido siempre está activo: el dashboard lo enciende al cargar, sin botón para activarlo. Si el
   navegador lo bloquea hasta que alguien toca la página, se enciende solo con el primer clic o tecla.
   En el TV se evita configurando el navegador para permitir sonido automático en este sitio (ver README).
   El sonido es una alarma de dos tonos. */
let actx = null, alarmMuted = false, alarmDown = '', alarmLast = 0;
const audioOn = () => actx?.state === 'running';
function unlockAudio() {
  try { if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); actx.onstatechange = () => { renderAlarmCtl(); alarmTick(); }; } } catch { return; }
  if (actx.state !== 'running') actx.resume().catch(() => {});
}
['pointerdown', 'keydown'].forEach(e => document.addEventListener(e, unlockAudio, true));
/* Un tono con ataque y caída cortos (sin clics) */
function tone(t, type, f, len, vol, f2) {
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.linearRampToValueAtTime(f2, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .02);
  g.gain.setValueAtTime(vol, t + len - .05); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t + len + .01);
}
/* Alarma de dos tonos (Re5 / La4), sin pausas: el patrón dura ALARM_EVERY s y se encadena */
const ALARM_EVERY = 1.2;
function beep() { const t = actx.currentTime + .01; tone(t, 'triangle', 587, .58, .5); tone(t + .6, 'triangle', 440, .58, .5); }
function alarmTick() {
  const d = statusItems().filter(i => i.level === 'down').map(i => i.k).join();
  if (d !== alarmDown) {
    /* Si cae algo nuevo, la alerta vuelve a sonar aunque estuviera silenciada */
    if (d.split(',').some(k => k && !alarmDown.split(',').includes(k))) { alarmMuted = false; alarmLast = 0; }
    alarmDown = d; renderAlarmCtl();
  }
  /* Parpadeo (ítem y marco rojo de la pantalla) mientras haya una caída sin silenciar */
  document.body.classList.toggle('alarm', !!d && !alarmMuted);
  if (d && !alarmMuted && audioOn() && Date.now() - alarmLast >= ALARM_EVERY * 1000 - 60) { beep(); alarmLast = Date.now(); }
}
function toggleMute() { alarmMuted = !alarmMuted; alarmLast = 0; renderAlarmCtl(); alarmTick(); $('.snd-slot button')?.focus(); }
function alarmCtl() {
  const b = (cls, ic, txt, fn) => `<button class="snd ${cls}" data-tv="snd" onclick="${fn}">${icon(ic, 16)}${txt}</button>`;
  /* Solo aparece durante una caída: el sonido siempre está activo, no hay botón para encenderlo */
  if (!alarmDown) return '';
  return alarmMuted ? b('', 'volume-x', 'Alerta silenciada · Reactivar', 'toggleMute()') : b('alert on', 'volume', 'Silenciar alerta', 'toggleMute()');
}
function renderAlarmCtl() { document.querySelectorAll('.snd-slot').forEach(el => { el.innerHTML = alarmCtl(); }); }

/* ---------- Modales del estado del servicio ----------
   Cabecera: título + resumen. Cuerpo: el detalle de lo monitoreado (flujo, tabla o checklist)
   y, si hay falla, responsable → qué falló. */
const mHead = (title, sub = '') => `<div class="m-head"><div class="m-title"><h3>${title}</h3>${sub ? `<span class="m-sub">${sub}</span>` : ''}</div>${closeBtn()}</div>`;
const stCell = (up, okTxt, downTxt, warn) => `<span class="stc ${up ? 'ok' : warn ? 'warn' : 'down'}">${icon(up ? 'check' : warn ? 'alert' : 'x', 16)}${up ? okTxt : downTxt}</span>`;

/* IVR: los dos alcances en una tabla */
function ivrTable() {
  const { line800, auto } = state.ivr, last = timeStr(new Date(state.lastCheck));
  return `<div class="dt-card"><table class="dt"><thead><tr><th>Alcance</th><th>Estado</th><th>Desde</th><th>Última verificación</th></tr></thead><tbody>
    <tr class="${line800.up ? '' : 'down'}"><td><b>Línea 800</b></td>
      <td>${stCell(line800.up, 'Operativa', 'Caída')}</td><td>${sinceTxt(line800.since)}</td><td>${last}</td></tr>
    <tr class="${auto.up ? '' : 'down'}"><td><b>Ingreso de llamadas</b></td>
      <td>${stCell(auto.up, 'Por el automatismo', 'Por línea directa', true)}</td><td>${sinceTxt(auto.since)}</td><td>${last}</td></tr>
  </tbody></table></div>`;
}

/* Flujo de la automatización: una caja por paso, conectadas en orden.
   La caja caída se pone roja y la conexión que sale de ella queda cortada. */
function flowDiagram() {
  return `<div class="flowd" role="list" aria-label="Pasos de la automatización, en orden">${state.steps.map((s, i) => {
    const link = i ? `<span class="fl-link ${state.steps[i - 1].up ? '' : 'cut'}" aria-hidden="true"></span>` : '';
    return link + `<div class="fl-step ${s.up ? '' : 'off'}" role="listitem" aria-label="Paso ${i + 1}: ${s.name}, ${s.up ? 'operativo' : 'caído'}">
      <div class="fl-top"><span class="fl-n">${i + 1}</span>${icon(s.icon, 20, s.up ? 'var(--icon-secondary)' : 'var(--icon-error)')}</div>
      <b>${s.name}</b>${respTag(s.resp)}
      <span class="fl-st">${s.up ? icon('check', 14) + 'Operativo' : icon('x', 14) + 'Caído hace ' + mmss(Date.now() - s.downSince)}</span></div>`;
  }).join('')}</div>`;
}

/* Enlaces: los dos siempre, con estado, latencia, desde cuándo y última verificación */
function linksTable() {
  return `<div class="dt-card"><table class="dt"><thead><tr><th>Enlace</th><th>Estado</th><th>Latencia</th><th>Desde</th><th>Última verificación</th></tr></thead>
    <tbody>${state.links.map(l => `<tr class="${l.up ? '' : 'down'}">
      <td><b>${l.name}</b><small>${l.role}</small></td>
      <td>${stCell(l.up, 'Operativo', 'Caído')}</td>
      <td>${l.up ? l.latency + ' ms' : '—'}</td>
      <td>${sinceTxt(l.since)}</td>
      <td>${timeStr(new Date(state.lastCheck))}</td></tr>`).join('')}</tbody></table></div>`;
}

/* Aplicaciones: checklist, una fila por aplicación que usa la automatización */
function appsTable() {
  return `<div class="dt-card"><table class="dt"><thead><tr><th>Aplicación</th><th>Estado</th><th>Última verificación</th></tr></thead>
    <tbody>${state.apps.list.map(a => `<tr class="${a.up ? '' : 'down'}">
      <td><div class="ck-cell"><span class="ck ${a.up ? 'ok' : 'down'}" aria-hidden="true">${icon(a.up ? 'check' : 'x', 14)}</span><b>${a.n}</b></div></td>
      <td>${stCell(a.up, 'Operativa', 'Sin respuesta')}</td>
      <td>${timeStr(new Date(state.lastCheck))}</td></tr>`).join('')}</tbody></table></div>`;
}

function openIssue(k) {
  const it = statusItems().find(i => i.k === k);
  const word = `<b class="lv-${it.level}">${it.stateTxt}</b>`;
  const lastCheck = `<p class="muted">Última verificación ${timeStr(new Date(state.lastCheck))}</p>`;
  let head, body, size = '', failed = '';

  if (k === 'auto') {
    const n = state.steps.length, up = state.steps.filter(s => s.up).length;
    head = mHead('Flujo de la automatización', `${word} · ${up} de ${n} pasos operativos`);
    body = flowDiagram();
    failed = state.steps.filter(s => !s.up).map(s => `<div class="fail">
      <div class="fail-top">${icon(s.icon, 18, 'var(--error-600)')}<b>${s.name}</b><span class="muted">· ${s.sub}</span><span style="margin-left:auto">${respTag(s.resp)}</span></div>
      <span class="muted">Caído desde las ${hhmm(new Date(s.downSince))} (hace ${mmss(Date.now() - s.downSince)}) · sistema: ${s.owner}</span>
      <code class="err">${SAMPLE_ERR[s.id]}</code></div>`).join('');
  } else if (k === 'links') {
    const n = state.links.length, up = state.links.filter(l => l.up).length;
    head = mHead('Detalle de enlaces', `${word} · ${up} de ${n} operativos`);
    const [main, bk] = state.links;
    const note = it.level === 'down' ? 'Ambos enlaces están caídos: no hay conectividad con la central.'
      : !main.up ? `El servicio sigue por el respaldo (${bk.name}), pero sin redundancia.`
      : !bk.up ? `El servicio funciona por ${main.name}, pero no hay respaldo si falla.` : '';
    body = linksTable() + (note ? `<p class="muted">${note}</p>` : '');
  } else if (k === 'apps') {
    const n = state.apps.list.length, up = n - appsDown().length;
    head = mHead('Detalle de aplicaciones', `${word} · ${up} de ${n} operativas`);
    body = appsTable() + `<div class="pending-note">${icon('info', 18)}<span>Aplicaciones de ejemplo: aún no se definen cuáles usa la automatización. Aquí se verá la lista real con su estado.</span></div>`;
  } else {
    const { line800, auto } = state.ivr;
    head = mHead('IVR', `${word}${!line800.up ? ' · no están entrando llamadas' : auto.up ? '' : ' · las llamadas no pasan por el automatismo'}`);
    const note = !line800.up ? 'Con la línea 800 caída no entran llamadas, ni por el automatismo ni por línea directa.'
      : !auto.up ? 'Mientras el IVR no esté operativo, las llamadas no pasan por el automatismo: entran por línea directa y se atienden en MicroSIP.' : '';
    body = ivrTable() + (note ? `<p class="muted">${note}</p>` : '');
  }
  if (k === 'auto' && it.ok) body += lastCheck;

  if (!it.ok) {
    const both = it.resp.length > 1;
    const respMsg = both ? 'La falla involucra pasos de Onnet y de Inelcom: cada uno debe revisar su parte.'
      : it.resp[0] === 'Onnet' ? 'La falla está del lado de Onnet: hay que escalarla a su equipo. Contacto de escalamiento por definir.'
      : 'La falla está del lado de Inelcom: la resuelve el equipo interno. Contacto de escalamiento por definir.';
    body += `<div class="resp-block">
        <div class="who"><span class="label">Responsable de la falla</span><div class="tags">${it.resp.map(respTag).join('')}</div></div>
        <p>${respMsg}</p></div>
      ${failed ? `<div class="m-sec"><span class="label">Qué falló</span><div class="fail-list">${failed}</div></div>` : ''}`;
  }
  openModal(head + body, size);
}

/* ---------- Modo manual: se cambia desde su modal ----------
   Se activa (con comentario opcional) o se desactiva. Se ve el efecto antes de confirmar, queda registro
   de los cambios de hoy y el aviso de confirmación permite deshacer durante 8 s. */
let op = { k: null, reason: '' }, opSnap = null;

function opLogHtml(k) {
  const list = [...state.opLog[k]].sort((a, b) => b.at - a.at);
  const what = e => e.to ? 'Activado' : 'Desactivado';
  return `<section class="op-log"><h4>Cambios de hoy</h4>${list.length ? `<ul>${list.map(e => `<li>
    <span class="op-t">${sinceTxt(e.at)}</span><b>${what(e)}</b><span class="op-who">${e.who}${e.reason ? ' · ' + esc(e.reason) : ''}</span></li>`).join('')}</ul>`
    : '<p class="tk-none">Sin cambios hoy.</p>'}</section>`;
}
/* Comentario opcional (modo manual y reasignación). Se guarda al escribir, sin re-dibujar. */
const commentField = (id, val, set, ph) => `<div class="m-sec"><label class="label" for="${id}">Comentario <span class="opt">(opcional)</span></label>
  <textarea class="textarea" id="${id}" rows="2" maxlength="200" placeholder="${ph}" oninput="${set}=this.value">${esc(val)}</textarea></div>`;

function openOp(k) { op = { k, reason: '' }; renderOp(); }
function renderOp() {
  /* Al re-dibujar se devuelve el foco al mismo control (opción o motivo) */
  const a = document.activeElement, key = a && $('#modal').contains(a) && (a.getAttribute('onclick') || a.getAttribute('onchange'));
  const on = state.manual, autoDown = state.steps.some(x => !x.up), waiting = TICKETS.filter(isUnassigned).length;
  const html = mHead('Modo manual') + `
    <div class="op-state ${on ? 'on' : ''}">${icon('hand', 24)}<div><b>${on ? 'Asignación manual' : 'Asignación automática'}</b>
      <span>${on ? `${state.manualBy ? state.manualBy + (state.manualReason ? ' · ' + esc(state.manualReason) : '') : 'Los tickets en espera se asignan desde este dashboard.'}`
        : 'La automatización asigna cada ticket nuevo a un especialista disponible.'}</span></div>
      <span class="op-count"><b>${waiting}</b> en espera de asignar</span></div>
    ${!on && autoDown ? `<div class="m-alert err" role="note">${icon('alert-c', 16)}La automatización está interrumpida: los tickets nuevos no se asignan solos. Se recomienda activar el modo manual.</div>` : ''}
    ${on && autoDown ? `<div class="m-alert warn" role="note">${icon('alert', 16)}La automatización sigue interrumpida: si desactivas el modo manual, los tickets nuevos no se asignarán.</div>` : ''}
    <div class="op-fx" role="note">${icon('info', 18)}<span>${on
      ? '<b>Al desactivarlo:</b> la automatización vuelve a asignar los tickets nuevos. Los que se asignaron a mano se mantienen con su especialista.'
      : '<b>Al activarlo:</b> se detiene la asignación automática. Los tickets nuevos quedan en <i>En espera de asignar</i> y cada uno se asigna con <i>Asignar</i>.'}</span></div>
    ${on ? '' : commentField('op-reason', op.reason, 'op.reason', 'Ej: la automatización no está asignando tickets')}
    ${opLogHtml('manual')}
    <div class="m-foot"><button class="btn-sec" onclick="closeModal()">Cancelar</button>${on
      ? `<button class="btn-pri" onclick="applyManual()">${icon('bot', 17)}Desactivar modo manual</button>`
      : `<button class="btn-warn" onclick="applyManual()">${icon('hand', 17)}Activar modo manual</button>`}</div>`;
  openModal(html, 'sm');
  if (key) [...$('#modal').querySelectorAll('[onclick],[onchange]')].find(e => (e.getAttribute('onclick') || e.getAttribute('onchange')) === key)?.focus();
}
const opSnapshot = () => JSON.parse(JSON.stringify({ manual: state.manual,
  manualSince: state.manualSince, manualBy: state.manualBy, manualReason: state.manualReason, opLog: state.opLog }));
function applyManual() {
  opSnap = opSnapshot();
  const now = Date.now(), on = !state.manual;
  Object.assign(state, on ? { manual: true, manualSince: now, manualBy: 'Tú', manualReason: op.reason.trim() || null } : { manual: false, manualSince: null, manualBy: null, manualReason: null });
  state.opLog.manual.push({ at: now, to: on, who: 'Tú', reason: on ? op.reason.trim() : '' });
  closeModal(); renderAll();
  toast(`${icon('check-circle', 20, 'var(--success-400)')}<span>Modo manual <b>${on ? 'activado' : 'desactivado'}</b></span><button class="toast-undo" onclick="undoOp()">Deshacer</button>`, 8000);
}
function undoOp() { if (!opSnap) return; Object.assign(state, opSnap); opSnap = null; renderAll(); hideToast(); }

/* =========================================================
   INDICADORES DE TICKETS (cada indicador abre su detalle)
   ========================================================= */
/* Indicadores neutros: solo se pintan cuando piden acción
   (rojo: fuera de SLA > 0 · naranjo: llamada esperando o pendientes de cambio de estado) */
function kpiTone(k) {
  if (k.danger && +val(k) > 0) return 't-red';
  if (k.warn && k.warn()) return 't-amber';
  return '';
}
function renderKpis() {
  $('#kpis').innerHTML = KPIS.map(k => `<button class="tile kpi ${kpiTone(k)}" onclick="openIndicator('${k.k}')">
    <span class="lbl">${k.l}</span><span class="val">${icon(k.i, 22, k.c)}${val(k)}</span></button>`).join('');
}

function ticketRows(list) {
  if (!list.length) return `<div class="empty">${icon('inbox', 26)}<span>Sin tickets en este indicador por ahora.</span></div>`;
  return `<div class="table-wrap"><table class="dtable"><thead><tr><th>ID</th><th>Especialista</th><th>VNO</th><th>Tipo</th><th>Tiempo</th><th></th></tr></thead><tbody>${list.map(t => `
    <tr><td><button class="t-id" style="font-size:14px" onclick="openTicket('${t.id}')">${t.id}</button></td>
    <td>${t.esp ? [...new Set(t.esp.map(e => e.n))].join(', ') : '<span class="s-no">Sin asignar</span>'}</td>
    <td>${t.vno}</td><td>${t.tipo ? tipoTag(t.tipo) : (t.slaTag ? slaTag(t.slaTag) : '')}</td>
    <td style="font-variant-numeric:tabular-nums;font-weight:700">${t.start ? mmss(elapsed(t)) : t.curso}</td>
    <td style="text-align:right">${t.q === 'hist' ? '' : actionBtn(t, true)}</td></tr>`).join('')}</tbody></table></div>`;
}

function openIndicator(k) {
  const x = KPIS.find(i => i.k === k);
  openModal(`<div class="m-head">${icon(x.i, 26, x.c)}<h3>${x.l}</h3>${closeBtn()}</div>
    ${x.f ? `<div class="m-sec"><span class="label">Tickets</span>${ticketRows(TICKETS.filter(x.f))}</div>` : ''}`);
}

/* =========================================================
   TICKETS
   ========================================================= */
/* Tipo de ticket (lo entrega Onnet). Si es Reaperturado, lleva cuántas veces: "Reaperturado ×2" */
const tipoTxt = (t, n) => t + (n ? ` ×${n}` : '');
const tipoTag = (t, n) => `<span class="tag ${{ Nuevo: 't-nuevo', Reaperturado: 't-reap', Devuelto: 't-dev', Consulta: 't-cons' }[t]}" ${n ? `title="${n} reapertura${n > 1 ? 's' : ''}"` : ''}>${tipoTxt(t, n)}</span>`;
const slaTag = s => s === 'in' ? '<span class="tag sla-in">Dentro de SLA</span>' : '<span class="tag sla-out">Fuera de SLA</span>';
const stTag = s => s === 'espera' ? '<span class="tag t-espera">En espera</span>' : s === 'curso' ? '<span class="tag t-curso">En curso</span>' : '';

/* Llamadas del ticket: la actual (si hay) y las anteriores.
   Prototipo: las anteriores son de ejemplo, derivadas del n° de ticket para que cada uno tenga las suyas
   y el tooltip del teléfono y el detalle muestren lo mismo. */
const onCallName = t => (t.esp || []).find(e => e.m === 'call')?.n;
const ownerName = t => (t.esp || []).filter(e => e.m === 'ticket').map(e => e.n).pop();
function callLog(t) {
  if (!t.call || t.call === 'none') return { now: null, prev: [] };
  const h = [...t.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const n = t.call === 'waiting' ? 0 : 1 + h % 2;
  const prev = Array.from({ length: n }, (_, i) => {
    const s = 95 + (h >>> (i * 5)) % 330;
    return { n: SPECS[(h + i * 5) % SPECS.length].name, d: Math.floor(s / 60) + ':' + pad(s % 60) };
  });
  const now = callLive(t) && onCallName(t) ? { n: onCallName(t), d: '10:21' } : null;
  return { now, prev };
}
/* Estado de la llamada, con el mismo color que el ícono de teléfono de la tarjeta */
/* Color del teléfono: verde con llamada en curso, rojo solo si el ticket está fuera de SLA, gris si ya terminó */
const callLive = t => t.call === 'active' || t.call === 'alert';
const phoneCls = t => t.q !== 'hist' && isLate(t) ? 'alert' : callLive(t) ? 'active' : '';

/* Ícono de teléfono: color según la llamada + historial en tooltip */
function phoneBox(t) {
  if (t.call === 'none' || t.call === 'waiting') return '';
  const cls = phoneCls(t);
  const { now, prev } = callLog(t);
  return `<span class="phone ${cls}" tabindex="0" aria-label="Historial de llamadas del ticket">${icon('phone', 15)}
    <span class="tip">${now ? `<span class="sec now">LLAMADA ACTUAL</span><span class="row">${now.n}<span>En llamada <b>${now.d}</b></span></span>` : ''}<span class="sec">LLAMADAS ANTERIORES</span>
    ${prev.map(c => `<span class="row">${c.n}<span>Duración <b>${c.d}</b></span></span>`).join('')}</span></span>`;
}
const espTags = t => (t.esp || []).map(e => `<span class="tag person">${icon(e.m === 'call' ? 'phone' : 'file', 13)}${e.n}</span>`).join('');
const vnoTag = t => `<span class="tag vno-tag">${t.vno}</span>`;

/* Botón asignar / reasignar (disponible en todas partes) */
function actionBtn(t, compact) {
  if (isUnassigned(t)) return `<button class="btn-line ${compact ? 'compact' : ''}" onclick="openAssign('${t.id}','assign')">${icon('user-plus', 15)}Asignar ticket</button>`;
  return `<button class="btn-line ${compact ? 'compact' : ''}" onclick="openAssign('${t.id}','reassign')">${icon('repeat', 15)}Reasignar</button>`;
}

/* Acción secundaria en el pie de la tarjeta: botón chico junto al SLA */
function miniAction(t) {
  if (isUnassigned(t)) return `<button class="btn-mini assign" onclick="openAssign('${t.id}','assign')" aria-label="Asignar ${t.id}">${icon('user-plus', 14)}Asignar</button>`;
  return `<button class="btn-mini" onclick="openAssign('${t.id}','reassign')" aria-label="Reasignar ${t.id}">${icon('repeat', 14)}Reasignar</button>`;
}
/* Lado derecho del pie: SLA (si aplica) + acción */
const footRight = (t, withSla = true) => `<span class="foot-r">${withSla ? `<span>SLA: ${t.sla || SLA_MIN} min</span>` : ''}${miniAction(t)}</span>`;

/* Reaperturas: una fila por reapertura (Reapertura 1, 2…), con su hora y quién tomó el ticket.
   occasions[0] es el ingreso original; occasions[n] la reapertura n; la última es la actual (datos vivos del ticket). */
function reopens(t) {
  const n = t.reopenCount || 0, occ = t.occasions || [];
  return Array.from({ length: n }, (_, k) => {
    const i = k + 1, cur = i === n;
    return { l: `Reapertura ${i}`, at: cur ? t.start : occ[i]?.at, esp: cur ? [...new Set((t.esp || []).map(e => e.n))] : occ[i]?.esp || [], cur };
  });
}
function reopenList(t, compact) {
  if (!t.reopenCount) return '';
  return `<ul class="reo ${compact ? 'compact' : ''}">${reopens(t).map(r => `<li class="${r.cur ? 'cur' : ''}">
    <span class="reo-h"><b>${r.l}</b>${r.cur ? '<span class="reo-now">Actual</span>' : ''}<span class="reo-t">${r.at ? sinceTxt(r.at) : ''}</span></span>
    <span class="reo-p">${r.esp.length ? r.esp.join(', ') : 'Sin asignar'}</span></li>`).join('')}</ul>`;
}

/* Reapertura: el reloj visible se reinició; la fecha original queda guardada */
function reopenLine(t) {
  if (!t.originalAt) return '';
  const o = new Date(t.originalAt);
  return `<span class="reopen-info" tabindex="0">${icon('rotate', 12)}Reaperturado ${hhmm(new Date(t.start))} · Original ${ddmm(o)} ${hhmm(o)}
    <span class="pop">El tiempo visible vuelve a cero cada vez que el ticket se reapertura.${reopenList(t, true)}</span></span>`;
}
const barPct = t => Math.min(100, elapsed(t) / (t.sla * MIN) * 100);

/* Aviso de reaperturas reiteradas (3 o más) */
const reopenAlert = t => manyReopens(t) ? `<div class="reopen-alert" role="note">${icon('rotate', 15)}Reaperturado ${t.reopenCount} veces · revisar el caso</div>` : '';

function waitingCard(t) {
  const cw = callWaitingOn(t);
  const wait = t.st === 'espera';
  return `<article class="ticket ${cw ? 'call-waiting' : ''} ${isLate(t) ? 'danger' : ''}" id="tk-${t.id}">
    ${reopenAlert(t)}
    ${cw ? `<div class="callbar" role="status"><span class="ring-ic">${icon('phone-in', 17)}</span>Llamada esperando<span class="who">· ${t.caller}</span><span class="w" data-cw="${t.id}">${mmss(Date.now() - t.callSince)}</span></div>` : ''}
    <div class="t-top"><div class="t-info">
      <div class="tags">${phoneBox(t)}${espTags(t)}${stTag(t.st)}${isLate(t) ? slaTag('out') : ''}${vnoTag(t)}${tipoTag(t.tipo, t.reopenCount)}</div>
      <button class="t-id" onclick="openTicket('${t.id}')">${t.id} <small>${t.origen ? 'Asignado por ' + t.origen : 'Sin asignar'}</small></button></div>
      <div class="t-time"><div class="l">${wait ? 'Tiempo sin asignar' : 'Tiempo en curso'}</div><div class="v" data-el="${t.id}" style="color:${wait ? timeColor(t) : 'var(--text-tertiary)'}">${mmss(elapsed(t))}</div></div></div>
    ${wait ? `<div style="display:flex;flex-direction:column;gap:10px"><div class="bar"><i data-bar="${t.id}" style="width:${barPct(t)}%;background:${timeColor(t)}"></i></div>
    <div class="t-foot"><span>${t.originalAt ? reopenLine(t) : icon('clock', 12) + 'Ingresó ' + hhmm(new Date(t.start))}</span>${footRight(t)}</div></div>` : `<div class="t-foot end">${footRight(t, false)}</div>`}
  </article>`;
}

function assignedCard(t) {
  const out = isOut(t);
  return `<article class="ticket ${out ? 'danger' : ''}" id="tk-${t.id}">
    ${reopenAlert(t)}
    ${t.pendingChange ? `<div style="display:flex"><span class="tag pending">${icon('clock', 13)}P. cambio de estado</span></div>` : ''}
    <div class="t-top"><div class="t-info">
      <div class="tags">${phoneBox(t)}${espTags(t)}${out ? slaTag('out') : ''}${vnoTag(t)}${tipoTag(t.tipo, t.reopenCount)}</div>
      <button class="t-id" onclick="openTicket('${t.id}')">${t.id} <small>Asignado ${t.origen === 'API' ? 'por API' : 'manual'}</small></button></div>
      <div class="t-time"><div class="l">${out ? 'Tiempo transcurrido' : 'Tiempo restante'}</div><div class="v" data-${out ? 'el' : 'rem'}="${t.id}" style="color:${out ? 'var(--text-error)' : timeColor(t)}">${out ? mmss(elapsed(t)) : mmss(remaining(t))}</div></div></div>
    ${out ? '' : `<div style="display:flex;flex-direction:column;gap:10px"><div class="bar"><i data-bar="${t.id}" style="width:${barPct(t)}%;background:${timeColor(t)}"></i></div>
    <div class="t-foot"><span>${t.originalAt ? reopenLine(t) : icon('clock', 12) + '<span data-tr="' + t.id + '">Transcurrido: ' + mmss(elapsed(t)) + '</span>'}</span>${footRight(t)}</div></div>`}
    ${out ? `<div class="t-foot end">${footRight(t, false)}</div>` : ''}
  </article>`;
}


/* Aviso rojo en la cabecera de la bandeja: cuántos tickets pasaron su SLA */
const latePill = list => { const n = list.filter(isLate).length; return n ? `<span class="count-pill late">${n} fuera de SLA</span>` : ''; };


function renderTickets() {
  /* Orden por urgencia: llamada esperando primero, luego el que lleva más tiempo sin asignar */
  const w = TICKETS.filter(t => t.q === 'wait').sort((a, b) => (callWaitingOn(b) - callWaitingOn(a)) || (elapsed(b) - elapsed(a)));
  $('#waiting').innerHTML = w.length ? w.map(waitingCard).join('') : `<div class="empty">${icon('check-circle', 26)}<span>Sin tickets en espera: todo está asignado.</span></div>`;
  const nWait = w.filter(callWaitingOn).length;
  $('#wait-pill').innerHTML = (nWait ? `<span class="count-pill"><i></i>${nWait} llamada${nWait > 1 ? 's' : ''} esperando</span>` : '') + latePill(w);
  /* Asignados: el que vence antes, arriba; los fuera de SLA quedan primero, en rojo */
  const asgList = TICKETS.filter(t => t.q === 'asg' || t.q === 'out').sort((a, b) => remaining(a) - remaining(b));
  $('#assigned').innerHTML = asgList.length ? asgList.map(assignedCard).join('') : `<div class="empty">${icon('inbox', 26)}<span>Sin tickets asignados en curso.</span></div>`;
  $('#asg-pill').innerHTML = latePill(asgList);
  renderHistory();
  outSig = TICKETS.filter(isLate).map(t => t.id).join();
  /* Contadores de cada bandeja */
  $('#wait-count').textContent = w.length;
  $('#asg-count').textContent = asgList.length;
}

/* Historial: búsqueda (n° de ticket, especialista o VNO) + filtros por SLA, asignación y VNO.
   Los controles se arman una sola vez para no perder el foco al re-dibujar. */
const histAll = () => TICKETS.filter(t => t.q === 'hist');
function initHistFilters() {
  const vnos = [...new Set(histAll().map(t => t.vno))].sort();
  const sel = (id, label, opts) => `<label class="h-sel"><span>${label}</span><select class="select" id="${id}" onchange="renderHistory(true)">${opts.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>`;
  $('#hist-filters').innerHTML = `
    <div class="search h-search"><input id="hist-q" type="search" aria-label="Buscar en el historial" placeholder="Buscar por n° de ticket, especialista o VNO" oninput="renderHistory(true)"></div>
    ${sel('hist-sla', 'SLA', [['all', 'Todos'], ['in', 'Dentro de SLA'], ['out', 'Fuera de SLA']])}
    ${sel('hist-org', 'Asignación', [['all', 'Todas'], ['API', 'Por API'], ['manual', 'Manual']])}
    ${sel('hist-vno', 'VNO', [['all', 'Todos'], ...vnos.map(v => [v, v])])}
    <button class="btn-out h-clear" id="hist-clear" onclick="clearHistFilters()" hidden>${icon('x', 15)}Limpiar</button>`;
}
function clearHistFilters() {
  $('#hist-q').value = ''; ['#hist-sla', '#hist-org', '#hist-vno'].forEach(s => { $(s).value = 'all'; });
  renderHistory(true); $('#hist-q').focus();
}
/* Tabla del historial: ordenable (ticket, especialista, duración, cierre), de 25 en 25; cada fila abre el detalle */
const HIST_PAGE = 20;
let histSort = { k: 'closedAt', dir: -1 }, histPage = 0;
const lastEsp = t => t.esp ? t.esp[t.esp.length - 1].n : '';
/* Hora de ingreso de un ticket cerrado = cierre − duración */
const histIn = t => t.closedAt - t.dur * 1000;
const HIST_COLS = [
  { k: 'id', l: 'Ticket', v: t => t.id },
  { k: 'esp', l: 'Especialista', v: lastEsp },
  { k: 'in', l: 'Ingreso', v: t => histIn(t), num: true },
  { l: 'VNO' }, { l: 'Tipo' }, { l: 'Asignación' },
  { k: 'dur', l: 'Duración', v: t => t.dur, num: true },
  { l: 'SLA' },
  { k: 'closedAt', l: 'Cierre', v: t => t.closedAt, num: true },
];
function sortHist(k) {
  histSort = histSort.k === k ? { k, dir: -histSort.dir } : { k, dir: HIST_COLS.find(c => c.k === k).num ? -1 : 1 };
  renderHistory(); document.querySelector(`[data-sort="${k}"]`)?.focus();
}
function goHist(n) {
  histPage = n; renderHistory();
  $('#history').closest('.card')?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  document.querySelector(`#history [data-pg="${n}"]`)?.focus({ preventScroll: true });
}
/* Páginas a mostrar: primera, última y vecinas de la actual; los saltos se marcan con "…" */
function pageList(cur, total) {
  const keep = new Set([0, total - 1, cur - 1, cur, cur + 1].filter(i => i >= 0 && i < total));
  const out = []; [...keep].sort((a, b) => a - b).forEach((i, k, arr) => { if (k && i - arr[k - 1] > 1) out.push(null); out.push(i); });
  return out;
}
function pager(cur, total) {
  if (total < 2) return '';
  const btn = (n, label, aria, dis) => `<button class="pg ${n === cur && !aria ? 'on' : ''}" ${dis ? 'disabled' : `onclick="goHist(${n})"`} ${aria ? `aria-label="${aria}"` : `data-pg="${n}" aria-label="Página ${n + 1}"`} ${n === cur && !aria ? 'aria-current="page"' : ''}>${label}</button>`;
  return `<nav class="pager" aria-label="Páginas del historial">
    ${btn(cur - 1, icon('chevron', 16, '', 'style="transform:scaleX(-1)"'), 'Página anterior', cur === 0)}
    ${pageList(cur, total).map(i => i === null ? '<span class="pg-gap" aria-hidden="true">…</span>' : btn(i, i + 1)).join('')}
    ${btn(cur + 1, icon('chevron', 16), 'Página siguiente', cur === total - 1)}</nav>`;
}
function renderHistory(reset) {
  if (reset) histPage = 0;
  const all = histAll();
  const q = $('#hist-q').value.trim().toLowerCase(), sla = $('#hist-sla').value, org = $('#hist-org').value, vno = $('#hist-vno').value;
  const col = HIST_COLS.find(c => c.k === histSort.k);
  const hist = all.filter(t => (!q || [t.id, t.vno, ...(t.esp || []).map(e => e.n)].join(' ').toLowerCase().includes(q))
    && (sla === 'all' || t.slaTag === sla) && (org === 'all' || t.origen === org) && (vno === 'all' || t.vno === vno))
    .sort((a, b) => { const x = col.v(a), y = col.v(b); return (x > y ? 1 : x < y ? -1 : 0) * histSort.dir; });
  const filtered = !!q || sla !== 'all' || org !== 'all' || vno !== 'all';
  const pages = Math.ceil(hist.length / HIST_PAGE);
  histPage = Math.max(0, Math.min(histPage, pages - 1));
  const from = histPage * HIST_PAGE, page = hist.slice(from, from + HIST_PAGE);
  const th = c => c.k
    ? `<th class="${c.num ? 'num' : ''}" aria-sort="${histSort.k === c.k ? (histSort.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button class="th-sort ${histSort.k === c.k ? 'on' : ''}" data-sort="${c.k}" onclick="sortHist('${c.k}')">${c.l}<span class="sort-ic" aria-hidden="true">${histSort.k === c.k ? (histSort.dir > 0 ? '↑' : '↓') : '↕'}</span></button></th>`
    : `<th>${c.l}</th>`;
  $('#history').innerHTML = !all.length ? `<div class="empty">${icon('history', 26)}<span>Todavía no hay tickets cerrados hoy.</span></div>`
    : !hist.length ? `<div class="empty">${icon('history', 26)}<span>Sin tickets con esta búsqueda o filtros.</span></div>`
    : `<div class="dt-card"><table class="dt hist"><thead><tr>${HIST_COLS.map(th).join('')}</tr></thead><tbody>${page.map(t => `
      <tr onclick="openTicket('${t.id}')">
        <td><button class="t-id" onclick="event.stopPropagation();openTicket('${t.id}')">${t.id}</button></td>
        <td>${lastEsp(t) || '—'}</td><td class="num">${fullTxt(histIn(t))}</td><td>${t.vno}</td><td>${t.tipo ? tipoTag(t.tipo, t.reopenCount) : ''}</td>
        <td>${t.origen === 'API' ? 'Por API' : 'Manual'}</td>
        <td class="num"><b style="color:${t.slaTag === 'out' ? 'var(--text-error)' : 'var(--text-success)'}">${t.curso}</b></td>
        <td>${slaTag(t.slaTag)}</td>
        <td class="num">${fullTxt(t.closedAt)}</td></tr>`).join('')}</tbody></table></div>
      <div class="h-foot"><span>Mostrando ${from + 1}–${from + page.length} de ${hist.length}</span>${pager(histPage, pages)}</div>`;
  $('#hist-count').textContent = filtered ? `${hist.length} de ${all.length}` : all.length;
  $('#hist-clear').hidden = !filtered;
}

/* Detalle del ticket */
/* ---------- Detalle de ticket ----------
   Arriba lo que hay que saber de un vistazo (estado, avisos, tiempo contra el SLA);
   abajo quién lo tiene, cómo llegó y su recorrido (ocasiones y llamadas). El reloj se actualiza solo. */
let mTk = null;
const qState = t => t.q === 'hist' ? ['Cerrado', 't-curso'] : isLate(t) ? ['Fuera de SLA', 'sla-out'] : isUnassigned(t) ? ['En espera', 't-espera'] : t.q === 'wait' ? ['En curso', 't-curso'] : ['Asignado', 't-curso'];
function tkTime(t) {
  if (t.q === 'hist') {
    return { l: 'Duración total', v: t.curso, c: t.slaTag === 'out' ? 'var(--text-error)' : 'var(--text-success)', pct: null,
      facts: [['Ingresó', fullTxt(histIn(t))], ['Cerrado', fullTxt(t.closedAt)], ['Cambio de estado', t.change], ['SLA', `${slaFor(t.tipo)} min`]] };
  }
  const out = isOut(t), wait = isUnassigned(t), curso = t.q === 'wait' && !wait, due = t.start + t.sla * MIN;
  const facts = [[t.originalAt ? 'Reaperturado' : t.tipo === 'Devuelto' ? 'Devuelto' : 'Ingresó', sinceTxt(t.start)], ['SLA', `${t.sla} min`], [Date.now() > due ? 'Venció' : 'Vence', sinceTxt(due)]];
  if (out) return { l: 'Tiempo transcurrido', v: mmss(elapsed(t)), c: 'var(--text-error)', pct: 100, bc: 'var(--error-600)', facts };
  if (t.q === 'asg') return { l: 'Tiempo restante', v: mmss(remaining(t)), c: timeColor(t), pct: barPct(t), bc: timeColor(t), facts };
  if (curso) return { l: 'Tiempo en curso', v: mmss(elapsed(t)), c: 'var(--text-secondary)', pct: null, facts };
  return { l: 'Tiempo sin asignar', v: mmss(elapsed(t)), c: timeColor(t), pct: barPct(t), bc: timeColor(t), facts };
}
function tkTimeHtml(t) {
  const x = tkTime(t);
  return `<div class="tk-clock"><span class="tk-l">${x.l}</span><b class="tk-v" style="color:${x.c}">${x.v}</b></div>
    <dl class="tk-facts">${x.facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    ${x.pct === null ? '' : `<div class="bar tk-bar" role="img" aria-label="${Math.round(x.pct)}% del SLA usado"><i style="width:${x.pct}%;background:${x.bc}"></i></div>`}`;
}
function tkAlerts(t) {
  const a = [];
  if (callWaitingOn(t)) a.push(`<div class="callbar" role="status"><span class="ring-ic">${icon('phone-in', 17)}</span>Llamada esperando<span class="who">· ${t.caller}</span><span class="w" data-cw="${t.id}">${mmss(Date.now() - t.callSince)}</span></div>`);
  if (t.q !== 'hist' && isLate(t)) a.push(`<div class="m-alert err" role="note">${icon('alert-c', 16)}Fuera de SLA desde las ${hhmm(new Date(t.start + t.sla * MIN))}${isUnassigned(t) ? ' · sigue sin asignar' : ''}</div>`);
  if (manyReopens(t)) a.push(`<div class="m-alert warn" role="note">${icon('rotate', 16)}Reaperturado ${t.reopenCount} veces · revisar el caso</div>`);
  if (t.pendingChange) a.push(`<div class="m-alert warn" role="note">${icon('clock', 16)}Pendiente de cambio de estado · no se ha actualizado en el plazo esperado</div>`);
  return a.length ? `<div class="m-alerts">${a.join('')}</div>` : '';
}
function openTicket(id) {
  const t = byId(id), back = TV ? tvBack : null;
  const [stL, stC] = qState(t);
  const owner = ownerName(t);
  const { now, prev } = callLog(t);
  const person = (n, ic, empty) => n ? `<span class="tk-person">${icon(ic, 15)}${n}</span>` : `<span class="tk-none">${empty}</span>`;
  const calls = [
    t.call === 'waiting' ? `<li><span class="tk-c-ic wait">${icon('phone-in', 14)}</span><b>${t.caller}</b><span>Esperando <b data-cw="${t.id}">${mmss(Date.now() - t.callSince)}</b></span></li>` : '',
    now ? `<li><span class="tk-c-ic ${phoneCls(t)}">${icon('phone', 14)}</span><b>${now.n}</b><span>En llamada <b>${now.d}</b></span></li>` : '',
    ...prev.map(c => `<li><span class="tk-c-ic">${icon('phone', 14)}</span><b>${c.n}</b><span>Duración <b>${c.d}</b></span></li>`),
  ].join('');
  const nCalls = prev.length + (now ? 1 : 0) + (t.call === 'waiting' ? 1 : 0);
  const sec = (h, n, body, empty) => `<section class="tk-sec"><h4>${h}${n ? ` <span class="count neutral">${n}</span>` : ''}</h4>${n ? body : `<p class="tk-none">${empty}</p>`}</section>`;
  openModal(`<div class="m-head tk-head">${icon('file', 26, 'var(--blue-support-500)')}
      <div class="tk-title"><h3>${t.id} <small>· ${t.vno}</small></h3>
        <div class="tags"><span class="tag ${stC}">${stL}</span>${t.tipo ? tipoTag(t.tipo, t.reopenCount) : ''}${t.q === 'hist' ? slaTag(t.slaTag) : ''}</div></div>
      ${closeBtn()}</div>
    ${tkAlerts(t)}
    <section class="tk-time ${t.q !== 'hist' && isLate(t) ? 'late' : ''}" id="m-time" aria-label="Tiempo y SLA">${tkTimeHtml(t)}</section>
    <dl class="tk-dl">
      <div><dt>Especialista asignado</dt><dd>${person(owner, 'file', t.q === 'hist' ? '—' : 'Sin asignar')}</dd></div>
      <div><dt>Asignación</dt><dd>${t.origen ? `<span class="tk-person">${icon(t.origen === 'API' ? 'bot' : 'hand', 15)}${t.origen === 'API' ? 'Por API' : 'Manual'}</span>` : '<span class="tk-none">Pendiente</span>'}</dd></div>
    </dl>
    <div class="tk-cols">${sec('Reaperturas', t.reopenCount || 0, reopenList(t), 'Sin reaperturas')}${sec('Llamadas', nCalls, `<ul class="tk-calls">${calls}</ul>`, 'Sin llamadas')}</div>
    <div class="m-foot">${TV ? (back ? `<button class="btn-sec" onclick="openTvList('${back.q}','${back.tipo}')">${icon('chevron', 15, '', 'style="transform:scaleX(-1)"')}Volver a la lista</button>` : '') + '<button class="btn-pri" onclick="closeModal()">Cerrar</button>'
      : `<button class="btn-sec" onclick="closeModal()">Cerrar</button>`}${TV || t.q === 'hist' ? '' : isUnassigned(t)
      ? `<button class="btn-pri" onclick="openAssign('${t.id}','assign')">${icon('user-plus', 17)}Asignar ticket</button>`
      : `<button class="btn-pri" onclick="openAssign('${t.id}','reassign')">${icon('repeat', 17)}Reasignar</button>`}</div>`, 'sm tk', true);
  mTk = t.id; tvBack = back;
}

/* =========================================================
   ASIGNAR / REASIGNAR (desde cualquier parte)
   ========================================================= */
let asg = { id: null, mode: 'reassign', pick: null, q: '', reason: '' };
function openAssign(id, mode) { asg = { id, mode, pick: null, q: '', reason: '' }; renderAssign(); }
/* Disponibles primero y, dentro de cada estado, el que tiene menos tickets */
const SPEC_ORDER = { disponible: 0, ocupado: 1, no_disponible: 2, desconectado: 3 };
function keepFocus(sel) { setTimeout(() => { const i = $(sel); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }

function renderAssign() {
  const t = asg.id ? byId(asg.id) : null;
  const reassign = asg.mode === 'reassign';
  const title = `<div class="as-title">${icon(reassign ? 'repeat' : 'user-plus', 26)}${reassign ? 'Reasignar ticket' : 'Asignar especialista'}${closeBtn()}</div>`;
  if (!t) {
    // Paso 1: elegir el ticket por ID (acceso global desde el Centro de operación)
    const pool = TICKETS.filter(x => x.q !== 'hist' && x.q !== 'off' && x.id.toLowerCase().includes(asg.q.toLowerCase()));
    openModal(title + `<p class="muted" style="font-size:14px">Reasignación de emergencia: busca el ticket por ID.</p>
      <div class="search"><input id="tk-q" aria-label="Buscar ticket por ID" placeholder="Ej: CS12846" value="${asg.q}" oninput="asg.q=this.value;renderAssign();keepFocus('#tk-q')"></div>
      <div class="tk-pick">${pool.map(x => `<button onclick="asg.id='${x.id}';asg.mode='${isUnassigned(x) ? 'assign' : 'reassign'}';asg.q='';renderAssign()"><b>${x.id}</b>${x.vno} · ${x.tipo || ''}<span class="muted" style="margin-left:auto">${x.esp ? x.esp[x.esp.length - 1].n : 'Sin asignar'}</span>${icon('chevron', 18, 'var(--icon-secondary)')}</button>`).join('') || '<div class="empty">Sin resultados</div>'}</div>`, 'sm');
    return;
  }
  const current = t.esp ? t.esp[t.esp.length - 1].n : null;
  const specs = SPECS.filter(s => s.name.toLowerCase().includes(asg.q.toLowerCase()))
    .sort((a, b) => (SPEC_ORDER[a.st] - SPEC_ORDER[b.st]) || (a.tickets - b.tickets));
  const stLabel = s => ({ disponible: '<span class="s-ok">Disponible</span>', ocupado: `<span class="s-busy">${s.sub}</span>`, no_disponible: `<span class="s-no">${s.sub}</span>`, desconectado: '<span class="s-off">Desconectado</span>' }[s.st]);
  const timeL = isUnassigned(t) ? 'Tiempo sin asignar' : 'Tiempo restante';
  const timeV = t.start ? (t.q === 'wait' ? mmss(elapsed(t)) : mmss(remaining(t))) : t.curso;
  openModal(title + `
    <div class="as-ticket"><div class="t-top"><div class="t-info"><div class="tags">${stTag(t.st)}${vnoTag(t)}${t.tipo ? tipoTag(t.tipo, t.reopenCount) : ''}</div><b style="font-size:20px;line-height:28px">${t.id}</b></div>
      <div class="t-time"><div class="l">${timeL}</div><div class="v" style="color:var(--text-secondary)">${timeV}</div></div></div>
      ${current ? `<div class="as-current">${icon('user', 16)}Asignado actualmente a <b>${current}</b></div>` : ''}</div>
    <div class="m-sec"><label for="sp-q" style="font-size:16px;font-weight:700">Selecciona especialista</label>
    <div class="search"><input id="sp-q" type="search" placeholder="Escribe el nombre de un especialista…" value="${asg.q}" oninput="asg.q=this.value;renderAssign();keepFocus('#sp-q')">
      <button class="btn-out" onclick="randomPick()">${icon('shuffle', 17)}Selección aleatoria</button></div></div>
    <div class="sp-list" role="radiogroup" aria-label="Especialistas">${specs.map(s => {
      const cur = s.name === current, off = s.st === 'desconectado';
      return `<button class="sp ${asg.pick === s.name ? 'sel' : ''}" role="radio" aria-checked="${asg.pick === s.name}" ${cur || off ? 'disabled' : ''} onclick="asg.pick='${s.name}';renderAssign()">
        ${icon('user-circle', 24, 'var(--text-secondary)')}<b>${s.name}${cur ? ' · actual' : ''}</b><span>Tickets actuales: <b>${s.tickets}</b></span>
        <span class="muted">${s.callMs ? 'En llamada: <b>' + mmss(s.callMs) + '</b>' : ''}</span>${stLabel(s)}</button>`;
    }).join('') || '<div class="empty">Sin especialistas con ese nombre.</div>'}</div>
    ${reassign ? commentField('motivo', asg.reason, 'asg.reason', 'Ej: el especialista se desconectó') : ''}
    <div class="m-foot"><button class="btn-sec" onclick="closeModal()">Cancelar</button>
      <button class="btn-pri" ${asg.pick ? '' : 'disabled'} onclick="confirmAssign()">${icon('check', 18)}${reassign ? 'Confirmar reasignación' : 'Asignar'}</button></div>`, 'sm');
}
function randomPick() {
  const t = byId(asg.id), current = t.esp ? t.esp[t.esp.length - 1].n : null;
  const pool = SPECS.filter(s => s.st === 'disponible' && s.name !== current);
  asg.pick = pool[Math.floor(Math.random() * pool.length)]?.name || null; renderAssign();
}
let undoSnap = null;
function confirmAssign() {
  const t = byId(asg.id), prev = t.esp ? t.esp[t.esp.length - 1].n : null;
  undoSnap = JSON.parse(JSON.stringify(t));
  t.esp = [{ n: asg.pick, m: 'ticket' }]; t.origen = 'manual';
  if (asg.reason.trim()) t.asgNote = asg.reason.trim();   // viaja con la reasignación a la API
  if (t.q === 'wait') {
    t.q = 'asg'; t.st = undefined;
    if (t.call === 'waiting') { t.call = 'active'; t.esp.unshift({ n: asg.pick, m: 'call' }); }
  }
  closeModal(); renderAll();
  toast(`${icon('check-circle', 20, 'var(--success-400)')}<span>${t.id} ${prev ? `reasignado de ${prev} a` : 'asignado a'} <b>${asg.pick}</b></span><button class="toast-undo" onclick="undoAssign()">Deshacer</button>`, 8000);
  highlight(t.id);
}
/* Deshacer la última asignación (restaura el ticket como estaba) */
function undoAssign() {
  if (!undoSnap) return;
  const t = byId(undoSnap.id);
  Object.keys(t).forEach(k => delete t[k]); Object.assign(t, undoSnap); undoSnap = null;
  renderAll(); hideToast(); highlight(t.id);
}
/* Lleva la vista y el foco al ticket que acaba de cambiar */
function highlight(id) {
  const el = document.getElementById('tk-' + id); if (!el) return;
  el.querySelector('.t-id')?.focus({ preventScroll: true });
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.animate([{ boxShadow: '0 0 0 4px rgba(53,126,178,.6)' }, { boxShadow: '0 0 0 0 rgba(53,126,178,0)' }], { duration: 1600 });
}

/* =========================================================
   ESPECIALISTAS + LLAMADAS
   ========================================================= */
/* Logueados: todos menos los desconectados. Los desconectados no se muestran (ni el total de la dotación):
   el estado de especialistas solo cuenta a quienes están en la operación. */
/* Tiempo en el estado actual: "12 min" o "1 h 05 min" */
const stTime = s => { const m = Math.max(0, Math.floor((Date.now() - s.since) / MIN)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${pad(m % 60)} min`; };
const logged = () => SPECS.filter(s => s.st !== 'desconectado').length;
const loggedList = () => SPECS.filter(s => s.st !== 'desconectado');
const SPEC_STATES = {
  disponible:    { l: 'Disponibles',    i: 'users',   c: 'var(--text-success)',      cls: 't-green' },
  no_disponible: { l: 'No disponibles', i: 'pause',   c: 'var(--text-warning)',      cls: 't-amber' },
  ocupado:       { l: 'Ocupados',       i: 'monitor', c: 'var(--blue-support-500)',  cls: 't-blue' },
};
function renderSpecs() {
  const n = logged(), cnt = k => SPECS.filter(s => s.st === k).length;
  const pct = Math.round((cnt('disponible') + cnt('ocupado')) / n * 100);
  $('#specs').innerHTML = `<div class="metric-head"><div class="total"><span>Logueados</span><b>${logged()}</b></div>
      <div class="breakdown"><div class="meter-row"><span>Disponibilidad</span><b>${pct}%</b></div>${peopleDots()}</div></div>
    <div class="tiles three">${Object.entries(SPEC_STATES).map(([k, s]) => `<button class="tile compact" onclick="openSpecState('${k}')"><span class="lbl"><i class="pdot ${k}" aria-hidden="true"></i>${s.l}</span><span class="val">${cnt(k)}</span></button>`).join('')}</div>`;
}
/* Un punto por especialista, del color de su estado (mismo orden y color que las tarjetas de abajo) */
function peopleDots() {
  const keys = Object.keys(SPEC_STATES);
  const list = loggedList().sort((a, b) => keys.indexOf(a.st) - keys.indexOf(b.st));
  const label = keys.map(k => `${SPECS.filter(s => s.st === k).length} ${SPEC_STATES[k].l.toLowerCase()}`).join(', ');
  return `<div class="pdots" role="img" aria-label="${label}">${list.map(s => `<i class="pdot ${s.st}" style="--c:${SPEC_STATES[s.st].c}" title="${s.name} · ${s.sub || SPEC_STATES[s.st].l.replace(/s$/, '')} · ${stTime(s)}"></i>`).join('')}</div>`;
}
/* Etiqueta del estado de un especialista (modal de estado y pestaña Especialistas) */
const specTag = x => x.st === 'disponible' ? `<span class="tag sla-in">${icon('check', 13)}Disponible</span>`
  : x.st === 'no_disponible' ? `<span class="tag" style="border-color:var(--border-warning);color:var(--text-warning)">${icon('pause', 13)}${x.sub}</span>`
  : x.st === 'ocupado' ? `<span class="tag" style="border-color:var(--blue-support-400);color:var(--blue-support-500)">${icon(x.sub === 'En llamada' ? 'phone' : 'file', 13)}${x.sub}</span>`
  : `<span class="tag vno-tag">Desconectado</span>`;
function openSpecState(k) {
  /* Quien lleva más tiempo en el estado va primero */
  const s = SPEC_STATES[k], list = SPECS.filter(x => x.st === k).sort((a, b) => a.since - b.since), tag = specTag;
  openModal(`<div class="m-head">${icon(s.i, 26, s.c)}<h3>Especialistas ${s.l.toLowerCase()}</h3>${closeBtn()}</div>
    <div class="people">${list.map(x => `<div class="row">${icon('user', 18, s.c)}${x.name}<span class="muted" style="font-size:12px;margin-left:14px">Tickets actuales: ${x.tickets}</span>${tag(x)}<span class="sp-time" title="Tiempo en este estado">${icon('clock', 14)}${stTime(x)}</span></div>`).join('') || '<div class="empty">Sin especialistas en este estado.</div>'}</div>`, 'sm');
}

/* =========================================================
   PESTAÑA ESPECIALISTAS (#especialistas)
   Tabla con los tiempos del día de cada especialista (todos, también los desconectados).
   El tramo en curso se suma en vivo a la columna de su estado actual. Ordenable por columna,
   con búsqueda por nombre o anexo y filtro por estado; abajo, el total del equipo.
   ========================================================= */
/* Columna de tiempo a la que suma el estado actual (Capacitación no tiene columna propia) */
const ST_COL = s => s.st === 'disponible' ? 'disp' : s.st === 'ocupado' ? (s.sub === 'En llamada' ? 'llam' : 'tick')
  : s.st === 'no_disponible' ? ({ Almuerzo: 'col', Pausa: 'brk', Baño: 'bano' }[s.sub] || null) : null;
const T_COLS = [['disp', 'T. Disponible'], ['col', 'T. Colación'], ['datos', 'T. en Datos'], ['tick', 'T. en Tickets'], ['brk', 'T. Break'], ['bano', 'T. Baño'], ['llam', 'T. Llamadas']];
const initials = n => n.split(' ').map(w => w[0]).slice(0, 2).join('');
const stSecs = (s, k) => s.dia[k] + (ST_COL(s) === k ? Math.max(0, Math.floor((Date.now() - s.since) / 1000)) : 0);
const stTotal = s => T_COLS.reduce((n, [k]) => n + stSecs(s, k), 0);
/* 28:30 · 1:05:15 · 0:00 */
const hms = sec => { const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), ss = pad(sec % 60); return h ? `${h}:${pad(m)}:${ss}` : `${m}:${ss}`; };
const ST_TABLE = [
  { k: 'name', l: 'Usuario', v: s => s.name },   /* el anexo va bajo el nombre */
  { k: 'st', l: 'Estado', v: s => SPEC_ORDER[s.st] * 10 + (s.sub === 'En llamada' ? 0 : 1) },
  ...T_COLS.map(([k, l]) => ({ k, l, v: s => stSecs(s, k), num: true, t: true })),
  { k: 'total', l: 'T. Total', v: stTotal, num: true, t: true, strong: true },
  { k: 'llamadas', l: 'Llamadas', v: s => s.llamadas, num: true },
  { k: 'ticketsDia', l: 'Tickets', v: s => s.ticketsDia, num: true },
  { k: 'vencidos', l: 'Vencidos', v: s => s.vencidos, num: true },
];
let stSort = { k: 'st', dir: 1 };
function initSpecFilters() {
  $('#st-filters').innerHTML = `
    <div class="search h-search"><input id="st-q" type="search" aria-label="Buscar especialista" placeholder="Buscar por nombre o anexo" oninput="renderSpecTable()"></div>
    <label class="h-sel"><span>Estado</span><select class="select" id="st-st" onchange="renderSpecTable()">
      <option value="all">Todos</option><option value="logged">Logueados</option>${[...Object.entries(SPEC_STATES), ['desconectado', { l: 'Desconectados' }]].map(([k, x]) => `<option value="${k}">${x.l}</option>`).join('')}</select></label>`;
}
function sortSpecs(k) {
  const c = ST_TABLE.find(x => x.k === k);
  stSort = stSort.k === k ? { k, dir: -stSort.dir } : { k, dir: c.num ? -1 : 1 };
  renderSpecTable(); document.querySelector(`[data-ssort="${k}"]`)?.focus();
}
function renderSpecTable() {
  const q = ($('#st-q')?.value || '').trim().toLowerCase(), f = $('#st-st')?.value || 'all';
  const col = ST_TABLE.find(c => c.k === stSort.k);
  const list = SPECS.filter(s => (!q || (s.name + ' ' + s.anexo).toLowerCase().includes(q))
      && (f === 'all' || (f === 'logged' ? s.st !== 'desconectado' : s.st === f)))
    .sort((a, b) => { const x = col.v(a), y = col.v(b); return ((x > y ? 1 : x < y ? -1 : 0) * stSort.dir) || a.name.localeCompare(b.name); });
  const th = c => `<th class="${c.num ? 'num' : ''}" aria-sort="${stSort.k === c.k ? (stSort.dir > 0 ? 'ascending' : 'descending') : 'none'}"><button class="th-sort ${stSort.k === c.k ? 'on' : ''}" data-ssort="${c.k}" onclick="sortSpecs('${c.k}')">${c.l}<span class="sort-ic" aria-hidden="true">${stSort.k === c.k ? (stSort.dir > 0 ? '↑' : '↓') : '↕'}</span></button></th>`;
  const cell = (c, s) => {
    const v = c.v(s);
    if (c.k === 'name') return `<td><div class="st-who"><span class="st-av ${s.st}" aria-hidden="true">${initials(s.name)}</span><span><b>${s.name}</b><small>${s.anexo}</small></span></div></td>`;
    if (c.k === 'st') return `<td>${specTag(s)}</td>`;
    if (c.k === 'vencidos') return `<td class="num">${v ? `<b class="st-venc">${v}</b>` : '0'}</td>`;
    const txt = c.t ? hms(v) : v, live = c.t && (ST_COL(s) === c.k || c.k === 'total') && s.st !== 'desconectado';
    return `<td class="num ${live ? 'live' : ''}">${c.strong ? `<b>${txt}</b>` : txt}</td>`;
  };
  const sum = c => list.reduce((n, s) => n + c.v(s), 0);
  const foot = ST_TABLE.map(c => c.k === 'name' ? `<td><b>Total equipo</b></td>` : !c.num ? '<td></td>'
    : `<td class="num"><b class="${c.k === 'vencidos' && sum(c) ? 'st-venc' : ''}">${c.t ? hms(sum(c)) : sum(c)}</b></td>`).join('');
  $('#spec-table').innerHTML = !list.length ? `<div class="empty">${icon('users', 26)}<span>Sin especialistas con esta búsqueda o filtro.</span></div>`
    : `<div class="dt-card"><table class="dt st-table"><thead><tr>${ST_TABLE.map(th).join('')}</tr></thead>
      <tbody>${list.map(s => `<tr class="${s.st === 'desconectado' ? 'off' : ''}">${ST_TABLE.map(c => cell(c, s)).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr>${foot}</tr></tfoot></table></div>`;
  $('#st-count').textContent = list.length === SPECS.length ? SPECS.length : `${list.length} de ${SPECS.length}`;
}

/* ---------- Navegación entre pestañas (Dashboard / Especialistas) por el # de la dirección ---------- */
const VIEW = () => location.hash === '#especialistas' ? 'spec' : 'dash';
function route() {
  const v = VIEW();
  document.body.dataset.view = v;
  document.querySelectorAll('.sidebar nav a[data-view]').forEach(a => { const on = a.dataset.view === v; a.classList.toggle('active', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  document.title = (v === 'spec' ? 'Especialistas' : 'Dashboard ServiceDesk') + ' · Onnet';
  if (v === 'spec') renderSpecTable();
}
addEventListener('hashchange', () => { route(); scrollTo(0, 0); });

/* Una tasa cruza su umbral (min o max de data.js) */
const rateBad = r => { const n = parseFloat(String(r.v).replace(',', '.')); return (r.min != null && n < r.min) || (r.max != null && n > r.max); };
/* Abandonadas se destacan solo cuando la tasa de abandono supera su meta (no por cada llamada abandonada) */
const abandonBad = () => rateBad(RATES.find(r => r.l === 'Abandono'));
/* =========================================================
   MÉTRICAS DE LLAMADAS
   Total del día + las cuatro tasas contra su meta. Solo números.
   ========================================================= */
const goalTxt = r => `Meta ${r.min != null ? '≥ ' + r.min : '≤ ' + r.max}%`;

function renderCalls() {
  const total = CALLS.atendidas + CALLS.abandonadas;
  const rate = (r, i) => {
    const bad = rateBad(r);
    return `<button class="cm-goal ${bad ? 'bad' : ''}" onclick="openCallMetric(${i})" aria-label="${r.l}: ${r.v}. ${goalTxt(r)}${bad ? ', fuera de la meta' : ''}">
      <span class="lbl">${r.l}</span>
      <b>${r.v}</b></button>`;
  };
  $('#calls').innerHTML = `
    <div class="cm-total">
      <div class="total"><span>Total de llamadas</span><b>${total}</b></div>
      <div class="cm-split">
        <span>${icon('check-circle', 16, 'var(--icon-success)')}<b>${CALLS.atendidas}</b> atendidas</span>
        <span class="${abandonBad() ? 'bad' : ''}">${icon('phone-missed', 16, abandonBad() ? 'var(--icon-error)' : 'var(--icon-secondary)')}<b>${CALLS.abandonadas}</b> abandonada${CALLS.abandonadas === 1 ? '' : 's'}</span>
      </div>
    </div>
    <div class="cm-goals">${RATES.map(rate).join('')}</div>`;
}

/* Detalle de una tasa: valor, meta, definición */
function openCallMetric(i) {
  const r = RATES[i], bad = rateBad(r);
  openModal(`<div class="m-head">${icon(r.i, 26, bad ? 'var(--icon-error)' : 'var(--icon-secondary)')}<h3>${r.l} <small>· hoy</small></h3>${closeBtn()}</div>
    <div class="box ${bad ? 'red' : ''}" style="width:100%">
      <b style="font-size:36px;line-height:42px;font-variant-numeric:tabular-nums;color:${bad ? 'var(--text-error)' : 'var(--text-primary)'}">${r.v}</b>
      <span class="muted" style="display:inline-flex;align-items:center;gap:6px">${icon(bad ? 'alert' : 'check-circle', 15, bad ? 'var(--icon-error)' : 'var(--icon-success)')}${bad ? 'Fuera de la meta' : 'Dentro de la meta'} · ${goalTxt(r)}</span>
    </div>
    <p class="m-desc">${r.d}</p>`, 'sm');
}

/* =========================================================
   MODAL / TOAST
   ========================================================= */
const closeBtn = () => `<button class="m-close" onclick="closeModal()" aria-label="Cerrar">${icon('x', 15)}</button>`;
let lastFocus = null;
const modalOpen = () => $('#overlay').classList.contains('open');
function openModal(html, size = '', tvOk = false) {
  if (TV && !tvOk) return;   // la pantalla de pared no se opera: en TV solo se abre el detalle de tickets (solo lectura)
  if (!modalOpen()) lastFocus = document.activeElement;
  mTk = null; mTv = null;
  const m = $('#modal'); m.className = 'modal ' + size; m.innerHTML = html; $('#overlay').classList.add('open');
  /* Nombre accesible del diálogo = su título; el fondo queda inerte mientras está abierto */
  const h = m.querySelector('h3, .as-title'); if (h) { h.id = 'm-title'; m.setAttribute('aria-labelledby', 'm-title'); }
  $('.shell').inert = true;
  if (!m.contains(document.activeElement)) m.querySelector('.m-close')?.focus();
}
function closeModal() {
  $('#overlay').classList.remove('open'); $('.shell').inert = false; mTv = null; tvBack = null;
  /* En TV las tarjetas se redibujan cada segundo: se vuelve a la misma por su data-tv */
  if (lastFocus?.dataset?.tv && !document.contains(lastFocus)) lastFocus = document.querySelector(`[data-tv="${lastFocus.dataset.tv}"]`);
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}
document.addEventListener('keydown', e => {
  if (!modalOpen()) return;
  if (e.key === 'Escape') { closeModal(); return; }
  /* Tab no sale del modal */
  if (e.key === 'Tab') {
    const f = [...$('#modal').querySelectorAll('button:not([disabled]),input,select,[tabindex="0"]')];
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }
});
let toastTimer;
function toast(h, ms = 3200) { const t = $('#toast'); t.innerHTML = h; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(hideToast, ms); }
function hideToast() { $('#toast').classList.remove('show'); }

/* =========================================================
   PANEL DE SIMULACIÓN (solo prototipo: no forma parte del diseño)
   ========================================================= */
function renderDemo() {
  $('#demo').innerHTML = `<h5>Pasos de la automatización</h5>
    ${state.steps.map(s => `<label><input type="checkbox" ${s.up ? '' : 'checked'} onchange="toggleStep('${s.id}',this.checked)">Caída: ${s.name}</label>`).join('')}
    <h5>Operación</h5>
    <label><input type="checkbox" ${state.manual ? 'checked' : ''} onchange="Object.assign(state,{manual:this.checked,manualSince:this.checked?Date.now():null,manualBy:null,manualReason:null});renderAll()">Modo manual activo</label>
    ${state.links.map((l, i) => `<label><input type="checkbox" ${l.up ? '' : 'checked'} onchange="setUp(state.links[${i}],!this.checked)">Caída: enlace ${l.name} (${l.role.toLowerCase()})</label>`).join('')}
    <label><input type="checkbox" ${state.apps.list[2].up ? '' : 'checked'} onchange="setUp(state.apps.list[2],!this.checked)">Caída: ${state.apps.list[2].n}</label>
    <label><input type="checkbox" ${state.ivr.line800.up ? '' : 'checked'} onchange="setUp(state.ivr.line800,!this.checked)">Caída: línea 800</label>
    <label><input type="checkbox" ${state.ivr.auto.up ? '' : 'checked'} onchange="setUp(state.ivr.auto,!this.checked)">IVR caído (llamadas por línea directa)</label>
    <label><input type="checkbox" ${state.callWaiting ? 'checked' : ''} onchange="state.callWaiting=this.checked;renderAll()">Llamada esperando en ticket</label>
    <h5>Tickets</h5>
    <label><input type="checkbox" ${TICKETS.some(t => t.q === 'out') ? '' : 'checked'} onchange="toggleOutSla(this.checked)">Sin llamadas fuera de SLA</label>
    <label><input type="checkbox" ${TICKETS.some(t => t._extra) ? 'checked' : ''} onchange="toggleLoad(this.checked)">Día con mucha carga (+12 tickets)</label>
    <h5>Conexión del dashboard</h5>
    <label><input type="checkbox" ${state.feedDown ? 'checked' : ''} onchange="state.feedDown=this.checked">Sin datos (el aviso aparece a los 30 s)</label>
    <p class="note">${TV ? '<a href="?">Volver a la vista de escritorio</a>' : '<a href="?tv=1">Abrir el modo TV</a>'}</p>
    <p class="note">Panel solo para revisar estados del prototipo; no forma parte del diseño.</p>`;
}
/* Oculta / restaura los tickets fuera de SLA de ejemplo */
function toggleOutSla(hide) {
  TICKETS.forEach(t => { if (hide && t.q === 'out') { t.q = 'off'; t._wasOut = true; } else if (!hide && t._wasOut) { t.q = 'out'; delete t._wasOut; } });
  renderAll();
}
/* Agrega / quita tickets de ejemplo para ver una bandeja llena (en TV: "+N más") */
function toggleLoad(on) {
  if (!on) { TICKETS = TICKETS.filter(t => !t._extra); renderAll(); return; }
  const vnos = ['Vtr', 'Entel', 'Telefónica'], tipos = ['Nuevo', 'Consulta', 'Devuelto'];
  for (let i = 0; i < 12; i++) {
    const wait = i % 2 === 0, spec = SPECS[(i * 3) % SPECS.length].name;
    TICKETS.push({ id: 'CS128' + (60 + i), _extra: true, q: wait ? 'wait' : 'asg', st: wait ? 'espera' : undefined, vno: vnos[i % 3], tipo: tipos[i % 3],
      start: Date.now() - (0.5 + i * 0.6) * MIN, sla: slaFor(tipos[i % 3]), call: 'none', ...(wait ? {} : { esp: [{ n: spec, m: 'ticket' }], origen: 'API' }) });
  }
  renderAll();
}
state.feedDown = false;   // solo prototipo: simula que el dashboard deja de recibir datos
/* Enlace o aplicación que cambia de estado: "Desde" pasa a ser ahora */
function setUp(x, up) { x.up = up; x.since = Date.now(); renderAll(); }
function toggleStep(id, down) { const s = state.steps.find(x => x.id === id); s.up = !down; s.downSince = down ? Date.now() - 95000 : null; renderAll(); }

/* =========================================================
   CICLO
   ========================================================= */
/* Re-render completo conservando el foco del teclado en el mismo control */
/* =========================================================
   MODO TV (?tv=1) · basado en la maqueta de jefatura
   Orden: estado del servicio, especialistas, llamadas de hoy y las dos bandejas. Sin cabecera ni leyenda.
   No lista tickets: los cuenta por tipo y pinta cada tipo según su ticket más urgente.
   Se redibuja cada segundo (es de solo lectura: no hay foco que cuidar).
   ========================================================= */
const TV_TIPOS = ['Nuevo', 'Devuelto', 'Reaperturado'];
/* Estado de un tipo = el de su ticket más urgente. Mismos cortes que el reloj de las tarjetas (timeColor). */
const TV_LV = {
  ok:    { l: 'En plazo',        i: 'check-circle' },
  soon:  { l: 'Pronto a vencer', i: 'alert' },
  out:   { l: 'Fuera de SLA',    i: 'alert-c' },
  none:  { l: 'Sin tickets',     i: 'check-circle' },
};
const LV_ORDER = ['ok', 'soon', 'out'];
/* Pronto a vencer: queda menos de este porcentaje del SLA (10 min → últimos 2:30; Devuelto 20 min → últimos 5:00) */
const TV_SOON = .25;
const slaLv = t => { const r = remaining(t) / (t.sla * MIN); return r < 0 ? 'out' : r < TV_SOON ? 'soon' : 'ok'; };
const TIPO_IC = { Nuevo: 'file', Devuelto: 'repeat', Reaperturado: 'rotate' };

function tvTile(list, tipo, q) {
  const l = list.filter(t => t.tipo === tipo), n = l.length;
  const lv = !n ? 'none'
    : l.map(slaLv).reduce((a, b) => LV_ORDER.indexOf(b) > LV_ORDER.indexOf(a) ? b : a, 'ok');
  const calls = l.filter(t => callLive(t) || callWaitingOn(t)).length;
  const x = TV_LV[lv];
  /* Lo que más lleva: en espera = cuánto lleva sin asignar; asignados = cuánto lleva abierto */
  const max = n ? mmss(Math.max(...l.map(elapsed))) : '';
  /* Nuevo es la prioridad: media fila y caja pintada. Devuelto y Reaperturado, en tono tenue. */
  const main = tipo === 'Nuevo';
  return `<button class="tvt ${lv} ${main ? 'strong main' : 'sec'}" data-tv="${q}-${tipo}" onclick="openTvList('${q}','${tipo}')"
      aria-label="${tipo}: ${n} ticket${n === 1 ? '' : 's'}, ${x.l.toLowerCase()}. Ver detalle">
    <b class="tvt-n">${n}</b>
    <div class="tvt-info"><span class="tvt-name">${icon(TIPO_IC[tipo], 26)}${tipo}</span><span class="tvt-st">${icon(x.i, 20)}${x.l}</span>
      ${n ? `<span class="tvt-max">${q === 'wait' ? 'Mayor espera' : 'Mayor tiempo'} <b>${max}</b></span>` : ''}</div>
    <span class="tvt-call ${calls ? 'on' : ''}">${icon('phone', 16)}${calls}</span>
    <span class="tvt-more" aria-hidden="true">${icon('chevron', 16)}</span></button>`;
}
function tvQueue(title, ic, list, q, pill) {
  const n = list.filter(t => TV_TIPOS.includes(t.tipo)).length;
  return `<section class="card tvq"><div class="tvq-h"><h2>${icon(ic, 28, 'var(--icon-secondary)')}${title}<span class="count neutral">${n}</span></h2>${pill}</div>
    <div class="tvq-tiles">${TV_TIPOS.map(tp => tvTile(list, tp, q)).join('')}</div></section>`;
}
/* Detalle de una tarjeta de la TV: qué tickets cuenta, del más urgente al menos. Solo lectura; cada fila abre el ticket. */
const TV_Q = { wait: 'Tickets en espera de asignar', asg: 'Tickets asignados' };
let mTv = null, tvBack = null;
const tvList = (q, tipo) => TICKETS.filter(t => (q === 'wait' ? t.q === 'wait' : t.q === 'asg' || t.q === 'out') && t.tipo === tipo)
  .sort((a, b) => remaining(a) - remaining(b));
function tvTime(t, q, tipo) {
  const r = remaining(t);
  return r < 0 ? { l: 'Fuera de SLA hace', v: mmss(-r), c: 'var(--text-error)' } : { l: 'Vence en', v: mmss(r), c: timeColor(t) };
}
function tvRows(q, tipo) {
  const l = tvList(q, tipo);
  if (!l.length) return `<div class="empty">${icon('inbox', 26)}<span>No hay tickets de este tipo ahora.</span></div>`;
  return `<div class="dt-card"><table class="dt tvl"><thead><tr><th>Ticket</th><th>VNO</th>${q === 'asg' ? '<th>Especialista</th>' : ''}<th>Llamada</th><th class="num">Tiempo</th></tr></thead><tbody>${l.map(t => {
    const x = tvTime(t, q, tipo), cw = callWaitingOn(t), live = callLive(t);
    return `<tr onclick="tvOpen('${t.id}')">
      <td><button class="t-id" data-tvr="${t.id}" onclick="event.stopPropagation();tvOpen('${t.id}')">${t.id}</button></td>
      <td>${t.vno}</td>${q === 'asg' ? `<td>${ownerName(t) || '<span class="s-no">Sin asignar</span>'}</td>` : ''}
      <td>${cw ? `<span class="tvl-call wait">${icon('phone-in', 14)}Esperando</span>` : live ? `<span class="tvl-call ${phoneCls(t)}">${icon('phone', 14)}En llamada</span>` : '<span class="s-no">—</span>'}</td>
      <td class="num"><small>${x.l}</small><b data-tvt="${t.id}" style="color:${x.c}">${x.v}</b></td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function openTvList(q, tipo) {
  const l = tvList(q, tipo);
  openModal(`<div class="m-head tk-head">${icon(TIPO_IC[tipo], 26, 'var(--blue-support-500)')}
      <div class="tk-title"><h3>${tipo} <span class="count neutral">${l.length}</span></h3><p class="tvl-sub">${TV_Q[q]} · del más urgente al menos urgente</p></div>
      ${closeBtn()}</div>
    <div id="tv-rows">${tvRows(q, tipo)}</div>
    <div class="m-foot"><button class="btn-pri" onclick="closeModal()">Cerrar</button></div>`, 'sm', true);
  mTv = { q, tipo, sig: l.map(t => t.id).join() };
}
function tvOpen(id) { tvBack = mTv; openTicket(id); }
/* Con la lista abierta: los tiempos corren; si cambian los tickets, se redibuja sin perder el foco */
function tvListTick() {
  if (!mTv || !modalOpen()) return;
  const { q, tipo } = mTv, l = tvList(q, tipo), sig = l.map(t => t.id).join();
  if (sig !== mTv.sig) {
    const f = document.activeElement?.dataset?.tvr;
    $('#tv-rows').innerHTML = tvRows(q, tipo); mTv.sig = sig;
    $('#modal .tk-title .count').textContent = l.length;
    (f && document.querySelector(`[data-tvr="${f}"]`) || (f && $('#modal .m-close')))?.focus();
    return;
  }
  l.forEach(t => { const el = document.querySelector(`[data-tvt="${t.id}"]`); if (!el) return; const x = tvTime(t, q, tipo); el.textContent = x.v; el.style.color = x.c; el.previousElementSibling.textContent = x.l; });
}
function renderTV() {
  const stale = isStale();
  const w = TICKETS.filter(t => t.q === 'wait'), a = TICKETS.filter(t => t.q === 'asg' || t.q === 'out');
  const late = a.filter(isLate).length;
  const cw = TICKETS.filter(callWaitingOn), cwMax = cw.length ? Math.max(...cw.map(t => Date.now() - t.callSince)) : 0;
  const over = cwMax > CALL_WAIT_S * 1000;
  const live = TICKETS.filter(t => (t.q === 'wait' || t.q === 'asg' || t.q === 'out') && callLive(t)).length;
  const ns = RATES.find(r => r.l === 'Nivel de servicio'), nsBad = rateBad(ns), abBad = abandonBad();
  const cnt = k => SPECS.filter(x => x.st === k).length;
  const calls = CALLS.atendidas + CALLS.abandonadas;
  const f = document.activeElement?.dataset?.tv;
  /* Cifra de las cards de especialistas y llamadas: ícono + número + nombre a la derecha */
  const m = (ic, n, l, cls = '', color = 'var(--icon-secondary)') =>
    `<div class="tvm ${cls}">${icon(ic, 30, color)}<b>${n}</b><span>${l}</span></div>`;
  /* Jerarquía: el total va como contador junto al título (igual que en las bandejas) y
     el nivel de servicio, que tiene meta, como aviso de estado a la derecha (igual que "N fuera de SLA") */
  $('#tv').innerHTML = `
    <section class="card status">${statusHtml(stale ? `<span class="tv-pill err">${icon('alert-c', 18)}Sin datos desde las ${timeStr(new Date(state.lastUpdate))}</span>` : '')}</section>
    <div class="tvduo">
      <section class="card tvrow">
        <div class="tvq-h"><h2>${icon('users', 28, 'var(--icon-secondary)')}Especialistas<span class="count neutral">${logged()} logueados</span></h2></div>
        <div class="tvms">${Object.entries(SPEC_STATES).map(([k, x]) => m(x.i, cnt(k), x.l, cnt(k) ? '' : 'zero', x.c)).join('')}</div>
      </section>
      <section class="card tvrow">
        <div class="tvq-h"><h2>${icon('phone', 28, 'var(--icon-secondary)')}Llamadas · hoy<span class="count neutral">${calls}</span></h2>
          <span class="tv-pill ns ${nsBad ? 'err' : 'ok'}">${icon(nsBad ? 'alert-c' : 'check-circle', 20)}Nivel de servicio <b>${ns.v.replace('%', ' %')}</b></span></div>
        <div class="tvms">
          ${m('check-circle', CALLS.atendidas, 'Atendidas')}
          ${m('phone-in', cw.length, 'En espera', over ? 'warn' : '', over ? 'var(--warning-700)' : 'var(--icon-secondary)')}
          ${m('headset', live, 'En atención ahora')}
          ${m('phone-missed', CALLS.abandonadas, 'Abandonadas', abBad ? 'bad' : '', abBad ? 'var(--error-600)' : 'var(--icon-secondary)')}
        </div>
      </section>
    </div>
    <div class="tvqs">
    ${tvQueue('Tickets en espera de asignar', 'timer', w, 'wait', cw.length
      ? `<span class="tv-pill warn">${icon('phone-in', 18)}${cw.length} llamada${cw.length > 1 ? 's' : ''} esperando</span>` : '')}
    ${tvQueue('Tickets asignados', 'user', a, 'asg', late ? `<span class="tv-pill err">${icon('alert-c', 18)}${late} fuera de SLA</span>` : '')}
    </div>`;
  if (f) document.querySelector(`[data-tv="${f}"]`)?.focus({ preventScroll: true });
  tvListTick();
}

function renderAll() {
  if (TV) renderTV();
  const a = document.activeElement;
  const key = a && (a.getAttribute('onclick') || a.getAttribute('onchange'));
  const box = key && a.closest('[id]')?.id;
  renderBanners(); renderStatus(); renderKpis(); renderTickets(); renderSpecs(); renderCalls(); renderDemo();
  if (box && !document.contains(a)) {
    const c = document.getElementById(box);
    const same = c && [c, ...c.querySelectorAll('[onclick],[onchange]')].find(e => (e.getAttribute('onclick') || e.getAttribute('onchange')) === key);
    same?.focus({ preventScroll: true });
  }
}

/* Cada segundo: contadores de tickets y barras de SLA */
let outSig = '';
function tick() {
  /* Pestaña Especialistas abierta: sus tiempos corren en vivo (no se re-dibuja si se está escribiendo en la búsqueda) */
  if (!TV && VIEW() === 'spec' && document.activeElement?.id !== 'st-q') renderSpecTable();
  /* Un asignado que vence pasa solo a "fuera de SLA" */
  if (TICKETS.filter(isLate).map(t => t.id).join() !== outSig) { renderAll(); if (mTk && modalOpen()) openTicket(mTk); return; }
  /* Detalle abierto: su reloj, barra y "vence" siguen corriendo */
  if (mTk && modalOpen()) { const t = byId(mTk); if (t?.start) $('#m-time').innerHTML = tkTimeHtml(t); }
  TICKETS.forEach(t => {
    if (!t.start) return;
    const el = document.querySelector(`[data-el="${t.id}"]`); if (el) { el.textContent = mmss(elapsed(t)); if (isUnassigned(t)) el.style.color = timeColor(t); }
    const rm = document.querySelector(`[data-rem="${t.id}"]`); if (rm) { rm.textContent = mmss(remaining(t)); rm.style.color = timeColor(t); }
    const tr = document.querySelector(`[data-tr="${t.id}"]`); if (tr) tr.textContent = 'Transcurrido: ' + mmss(elapsed(t));
    const b = document.querySelector(`[data-bar="${t.id}"]`); if (b) { b.style.width = barPct(t) + '%'; if (t.q === 'asg' || isUnassigned(t)) b.style.background = timeColor(t); }
    document.querySelectorAll(`[data-cw="${t.id}"]`).forEach(cw => { cw.textContent = mmss(Date.now() - t.callSince); });
  });
  if (TV) renderTV();
  // Verificación de salud simulada cada 15 s (no re-dibuja: así no se pierde el foco)
  if (Date.now() - state.lastCheck > 15000) state.lastCheck = Date.now();
  // Llegada de datos simulada cada 5 s; si se corta, a los 30 s se avisa y las luces pasan a gris
  if (!state.feedDown && Date.now() - state.lastUpdate >= 5000) state.lastUpdate = Date.now();
  if (isStale() !== document.body.classList.contains('stale')) { document.body.classList.toggle('stale', isStale()); renderBanners(); }
}

/* El prototipo parte sin tickets fuera de SLA: los que se acercan al límite pasan solos a rojo.
   Los de ejemplo se pueden traer de vuelta desde Simular estados. */
initHistFilters(); initSpecFilters(); route(); toggleOutSla(true); unlockAudio(); alarmTick(); setInterval(tick, 1000);
/* La alerta revisa cada 250 ms para que la sirena se encadene sin pausas */
setInterval(alarmTick, 250);
