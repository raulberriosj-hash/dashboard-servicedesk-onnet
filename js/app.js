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
const byId = id => TICKETS.find(t => t.id === id);

const elapsed = t => Date.now() - t.start;
const remaining = t => t.sla * MIN - elapsed(t);
/* Color del tiempo restante: verde > 50% del SLA, naranjo 25–50%, rojo < 25% o vencido */
const timeColor = t => { const r = remaining(t) / (t.sla * MIN); return r < .25 ? 'var(--error-600)' : r < .5 ? 'var(--warning-600)' : 'var(--success-700)'; };
const isUnassigned = t => t.q === 'wait' && t.st === 'espera';
/* Fuera de SLA: lo marca la API (q='out') o un asignado cuyo tiempo restante llegó a cero */
const isOut = t => t.q === 'out' || (t.q === 'asg' && remaining(t) < 0);
/* Cualquier ticket abierto que pasó su SLA (asignado o todavía en espera): su tarjeta se pinta roja en su propia bandeja */
const isLate = t => isOut(t) || (isUnassigned(t) && remaining(t) < 0);
const appsDown = () => state.apps.list.filter(a => !a.up);
const callWaitingOn = t => t.call === 'waiting' && state.callWaiting;
/* Hay una llamada esperando en algún ticket sin asignar */
const callWaitingNow = () => state.callWaiting && TICKETS.some(t => t.call === 'waiting');
/* Datos atrasados: si no llega una actualización en 30 s, la pantalla lo dice (no muestra datos viejos como si fueran actuales) */
const STALE_MS = 30000;
const isStale = () => Date.now() - state.lastUpdate > STALE_MS;

/* ---------- Indicadores de tickets (danger: se pinta en rojo cuando es > 0) ---------- */
const KPIS = [
  { k: 'tpa', l: 'T. promedio de asignación', i: 'clock', c: 'var(--blue-support-500)', v: '4:30', d: 'Tiempo medio entre el ingreso del ticket y su asignación a un especialista (automática o manual), en la jornada.', f: t => t.q === 'asg' },
  { k: 'sla', l: 'Tickets dentro de SLA', i: 'check-circle', c: 'var(--text-success)', v: '6', d: 'Tickets atendidos antes de que venza su SLA.', f: t => t.q === 'asg' && !isOut(t) },
  { k: 'res', l: 'Tickets resueltos', i: 'file', c: 'var(--text-success)', v: '20', d: 'Tickets marcados como resueltos hoy.', f: t => t.q === 'hist' },
  { k: 'asg', l: 'Tickets asignados', i: 'user', c: 'var(--corporate-700)', v: '19', d: 'Tickets con especialista asignado. Distingue asignación por API y manual.', f: t => t.q === 'asg' || t.q === 'out' },
  { k: 'esc', l: 'Tickets escalados', i: 'share', c: 'var(--support-600)', v: '0', d: 'Tickets derivados a otro nivel de soporte.', f: () => false },
  { k: 'esp', l: 'En espera de asignar', i: 'timer', c: 'var(--text-warning)', v: () => TICKETS.filter(isUnassigned).length, d: 'Tickets que aún no tienen especialista.', f: isUnassigned, warn: callWaitingNow },
  { k: 'pce', l: 'Pendientes cambio de estado', i: 'alert', c: 'var(--warning-600)', v: () => TICKETS.filter(t => t.pendingChange).length, d: 'Tickets asignados cuyo estado no se ha actualizado en el plazo esperado.', f: t => t.pendingChange, warn: () => TICKETS.some(t => t.pendingChange) },
  { k: 'ing', l: 'Tickets ingresados', i: 'history', c: 'var(--blue-support-500)', v: '20', d: 'Total de tickets que entraron hoy por cualquier canal.', f: t => t.q !== 'hist' && t.q !== 'off' },
  { k: 'fsla', l: 'Fuera de SLA', i: 'alert-c', c: 'var(--text-error)', v: () => TICKETS.filter(isLate).length, d: 'Tickets que superaron su SLA y siguen abiertos.', f: isLate, danger: true },
  { k: 'cer', l: 'Tickets cerrados', i: 'inbox', c: 'var(--text-tertiary)', v: '138', d: 'Tickets cerrados en el período.', f: t => t.q === 'hist' },
];
const val = x => typeof x.v === 'function' ? x.v() : x.v;

/* =========================================================
   BANNERS
   ========================================================= */
function renderBanners() {
  const b = [];
  if (isStale()) b.push(`<div class="banner red" role="alert">${icon('alert-c', 22)}<span class="grow"><b>Sin datos desde las ${hhmm(new Date(state.lastUpdate))}:${pad(new Date(state.lastUpdate).getSeconds())}.</b> La información en pantalla puede estar desactualizada: revisar la conexión del dashboard.</span></div>`);
  const down = state.steps.filter(s => !s.up);
  if (down.length) b.push(`<div class="banner red" role="alert">${icon('alert-c', 22)}<span class="grow"><b>Automatización interrumpida:</b> ${down.map(s => s.name).join(', ')} ${down.length > 1 ? 'están caídos' : 'está caído'}. Los tickets nuevos no se asignan automáticamente.</span><button onclick="openIssue('auto')">Ver qué hacer</button></div>`);
  if (state.manual) b.push(`<div class="banner amber" role="status">${icon('hand', 22)}<span class="grow"><b>Modo manual activo.</b> La asignación automática está detenida: los tickets se asignan desde este dashboard.</span></div>`);
  if (!state.ivr) b.push(`<div class="banner red" role="alert">${icon('phone-missed', 22)}<span class="grow"><b>IVR caído, operando por MicroSIP.</b> Las llamadas se atienden directamente por MicroSIP mientras el IVR no esté operativo.</span><button onclick="openIssue('ivr')">Ver qué hacer</button></div>`);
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
   + contexto (entrada de llamadas, modo manual).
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
    { k: 'ivr', name: 'IVR', icon: 'dialpad', ok: state.ivr, okTxt: 'Operativo', downTxt: 'Caído',
      sub: state.ivr ? 'Las llamadas pasan por el IVR' : 'Operando por MicroSIP', resp: [state.ivrResp] },
    { k: 'links', ...linksStatus() },
    { k: 'apps', name: 'Aplicaciones', icon: 'monitor', ok: !appsDown().length, okTxt: 'Operativas', downTxt: 'Con falla',
      resp: [...new Set(appsDown().map(a => a.resp))] },
  ].map(i => ({ level: i.ok ? 'ok' : 'down', stateTxt: i.ok ? i.okTxt : i.downTxt, ...i }));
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
  const r = state.routing === 'smart';
  $('#ctx').innerHTML = `
    <button class="ctx-item" onclick="openOp('routing')" aria-label="Entrada de llamadas: ${r ? 'Smart routing' : 'Cola general'}">
      <span class="ctx-lbl">Entrada de llamadas</span>
      <span class="segv" aria-hidden="true"><span class="${r ? 'on' : ''}">Smart routing</span><span class="${r ? '' : 'on'}">Cola general</span></span>
    </button>
    <button class="ctx-item" onclick="openOp('manual')" aria-label="Modo manual: ${state.manual ? 'activo' : 'inactivo'}">
      <span class="ctx-lbl">Modo manual</span>
      <span class="chip ${state.manual ? 'on' : ''}">${icon('hand', 14)}${state.manual ? 'Activo' : 'Inactivo'}</span>
    </button>`;
  $('#status').innerHTML = `
    <h2>Estado del servicio</h2>
    <div class="checks">${statusItems().map(i => `
      <button class="check ${i.level}" onclick="openIssue('${i.k}')" aria-label="${i.name}: ${i.stateTxt}${i.ok ? '' : '. Responsable: ' + i.resp.join(' y ')}">
        <span class="light" aria-hidden="true"></span>
        <b class="ck-name">${i.name}</b>
        <span class="ck-state">${i.stateTxt}</span>
        ${i.ok ? '' : `<span class="ck-resp">${i.resp.map(respTag).join('')}</span>`}
      </button>`).join('')}
    </div>`;
}

/* ---------- Modales del estado del servicio ----------
   Cabecera: título + resumen. Cuerpo: el detalle de lo monitoreado (flujo, tabla o checklist)
   y, si hay falla, responsable → qué falló. */
const mHead = (title, sub) => `<div class="m-head"><div class="m-title"><h3>${title}</h3><span class="m-sub">${sub}</span></div>${closeBtn()}</div>`;
const stCell = (up, okTxt, downTxt) => `<span class="stc ${up ? 'ok' : 'down'}">${icon(up ? 'check' : 'x', 16)}${up ? okTxt : downTxt}</span>`;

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
    size = 'sm';
    head = mHead('IVR', `${word} · ${state.ivr ? 'las llamadas pasan por el IVR' : 'operando por MicroSIP'}`);
    body = it.ok ? lastCheck : '';
    failed = `<div class="fail"><div class="fail-top">${icon('dialpad', 18, 'var(--error-600)')}<b>El IVR no responde</b></div>
      <span class="muted">Las llamadas se atienden directamente por MicroSIP mientras el IVR no esté operativo.</span>
      <span class="microsip">${icon('phone', 14)}Operando por MicroSIP</span></div>`;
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

/* Contexto: entrada de llamadas y modo manual (solo informativo) */
function openOp(k) {
  const H = (ic, t, color) => `<div class="m-head">${icon(ic, 26, color)}<h3>${t}</h3>${closeBtn()}</div>`;
  let html;
  if (k === 'routing') {
    const r = state.routing === 'smart';
    const active = '<b style="color:var(--text-success)">● Activa ahora</b>';
    html = H('fork', 'Entrada de llamadas', 'var(--blue-support-500)') + `
      <div class="m-grid">
        <div class="box ${!r ? 'green' : ''}"><b>Cola general</b><span class="muted">Todas las llamadas entran a una sola cola y se reparten por orden de llegada.</span>${!r ? active : ''}</div>
        <div class="box ${r ? 'green' : ''}"><b>Smart routing</b><span class="muted">Las llamadas se enrutan según reglas (VNO, tipo de ticket, especialista).</span>${r ? active : ''}</div>
      </div>
      <div class="m-sec"><span class="label">Llamadas de hoy por vía</span><table class="dtable"><thead><tr><th>Vía</th><th>Llamadas</th><th>Desde</th></tr></thead><tbody>
      <tr><td>Smart routing</td><td><b>${r ? 21 : 14}</b></td><td>${r ? '08:00' : '08:00 – 10:12'}</td></tr><tr><td>Cola general</td><td><b>${r ? 0 : 7}</b></td><td>${r ? '—' : '10:12'}</td></tr></tbody></table></div>
      <div class="pending-note">${icon('lock', 18)}<span>El cambio de vía no se hace desde el dashboard (fuera de alcance por ahora).</span></div>`;
  } else {
    html = H('hand', 'Modo manual', state.manual ? 'var(--warning-600)' : 'var(--icon-secondary)') + `
      <div class="box ${state.manual ? 'amber' : ''}"><b style="font-size:18px;color:${state.manual ? 'var(--text-warning)' : 'var(--text-tertiary)'}">${state.manual ? 'Activo' : 'Inactivo'}</b>
      <span class="muted">${state.manual ? 'Activado a las 10:41. Mientras esté activo, cada ticket en espera debe asignarse con el botón “Asignar”.' : 'La automatización está asignando los tickets.'}</span></div>
      <div class="pending-note">${icon('lock', 18)}<span>Activar o desactivar el modo manual desde aquí no está contemplado por ahora; el dashboard solo informa el estado.</span></div>`;
  }
  openModal(html, 'sm');
}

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
/* En TV solo lo que es trabajo del especialista ahora, no desempeño ni automatización.
   Asignados = los que están abiertos en este momento (lo mismo que la bandeja). */
const TV_KPIS = ['fsla', 'esp', 'pce', 'asg'];
const tvVal = k => k.k === 'asg' ? TICKETS.filter(t => t.q === 'asg' || t.q === 'out').length : val(k);
function renderKpis() {
  if (TV) {
    $('#kpis').innerHTML = TV_KPIS.map(id => KPIS.find(x => x.k === id)).map(k => `<div class="tile kpi ${kpiTone(k)}">
      <span class="val">${icon(k.i, 38, k.c)}${tvVal(k)}</span><span class="lbl">${k.l}</span></div>`).join('');
    return;
  }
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

/* Ícono de teléfono: color según la llamada + historial en tooltip */
function phoneBox(t) {
  if (t.call === 'none' || t.call === 'waiting') return '';
  const cls = t.call === 'active' ? 'active' : t.call === 'alert' ? 'alert' : '';
  const now = t.call === 'active' && t.esp ? `<span class="sec now">LLAMADA ACTUAL</span><span class="row">${t.esp[0].n}<span>En llamada <b>10:21</b></span></span>` : '';
  return `<span class="phone ${cls}" tabindex="0" aria-label="Historial de llamadas del ticket">${icon('phone', 15)}
    <span class="tip">${now}<span class="sec">LLAMADAS ANTERIORES</span>
    <span class="row">Santiago Torres<span>Duración <b>5:13</b></span></span>
    <span class="row">Felipe Ríos<span>Duración <b>2:51</b></span></span></span></span>`;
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

/* Reapertura: el reloj visible se reinició; la fecha original queda guardada */
function reopenLine(t) {
  if (!t.originalAt) return '';
  const o = new Date(t.originalAt);
  return `<span class="reopen-info" tabindex="0">${icon('rotate', 12)}Reaperturado ${hhmm(new Date(t.start))} · Original ${ddmm(o)} ${hhmm(o)}
    <span class="pop">El tiempo visible vuelve a cero cada vez que el ticket se reapertura. La fecha de ingreso original (${ddmm(o)} ${hhmm(o)}) y las ${t.reopenCount} reapertura(s) quedan registradas en el detalle del ticket.</span></span>`;
}
const barPct = t => Math.min(100, elapsed(t) / (t.sla * MIN) * 100);

function waitingCard(t) {
  const cw = callWaitingOn(t);
  const wait = t.st === 'espera';
  return `<article class="ticket ${cw ? 'call-waiting' : ''} ${isLate(t) ? 'danger' : ''}" id="tk-${t.id}">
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

function historyCard(t) {
  const out = t.slaTag === 'out';
  return `<article class="ticket" id="tk-${t.id}"><div class="t-top"><div class="t-info">
    <div class="tags">${phoneBox(t)}${espTags(t)}${vnoTag(t)}${slaTag(t.slaTag)}</div>
    <button class="t-id" onclick="openTicket('${t.id}')">${t.id} <small>Asignado ${t.origen === 'API' ? 'por API' : 'manual'}</small></button></div>
    <div class="t-time"><div class="l">Duración</div><div class="v" style="color:${out ? 'var(--text-error)' : 'var(--text-success)'}">${t.curso}</div></div></div>
    <div class="t-foot"><span>${icon('clock', 12)}Cambio de estado: ${t.change}</span></div>
  </article>`;
}

/* Aviso rojo en la cabecera de la bandeja: cuántos tickets pasaron su SLA */
const latePill = list => { const n = list.filter(isLate).length; return n ? `<span class="count-pill late">${n} fuera de SLA</span>` : ''; };

/* ---------- Fila compacta para TV: ID, avisos, especialista · VNO · tipo, tiempo grande y barra de SLA ---------- */
function tvRow(t) {
  const late = isLate(t), cw = callWaitingOn(t), wait = isUnassigned(t), out = isOut(t);
  const curso = t.q === 'wait' && !wait;   // en espera pero ya en curso con un especialista
  const who = t.esp ? t.esp[t.esp.length - 1].n : 'Sin asignar';
  /* Estado del ticket, siempre visible junto al ID; fuera de SLA manda sobre los demás */
  const st = late ? `<span class="tv-flag late">${icon('alert-c', 22)}Fuera de SLA</span>`
    : wait ? '<span class="tv-flag espera">En espera</span>'
    : `<span class="tv-flag neutral">${curso ? 'En curso' : 'Asignado'}</span>`;
  const flags = [st,
    cw ? `<span class="tv-flag call">${icon('phone-in', 22)}Llamando <b data-cw="${t.id}">${mmss(Date.now() - t.callSince)}</b></span>` : '',
    t.pendingChange ? `<span class="tv-flag pend">${icon('clock', 22)}Pend. cambio de estado</span>` : '',
  ].join('');
  const meta = [who, t.vno, t.tipo && tipoTxt(t.tipo, t.reopenCount)].filter(Boolean).join(' · ');
  let lbl, v, color;
  if (out) { lbl = 'Transcurrido'; v = `<b class="v" data-el="${t.id}">${mmss(elapsed(t))}</b>`; color = 'var(--text-error)'; }
  else if (t.q === 'asg') { lbl = 'Restante'; v = `<b class="v" data-rem="${t.id}">${mmss(remaining(t))}</b>`; color = timeColor(t); }
  else { lbl = curso ? 'En curso' : 'Sin asignar'; v = `<b class="v" data-el="${t.id}">${mmss(elapsed(t))}</b>`; color = curso ? 'var(--text-tertiary)' : timeColor(t); }
  const bar = curso ? '' : `<div class="bar"><i data-bar="${t.id}" style="width:${barPct(t)}%;background:${out ? 'var(--error-600)' : timeColor(t)}"></i></div>`;
  return `<article class="tv-row ${late ? 'late' : ''} ${cw ? 'call' : ''}" id="tk-${t.id}" data-late="${late ? 1 : ''}">
    <div class="tv-main"><b class="tv-id">${t.id}</b>${flags}</div>
    <div class="tv-meta">${meta}</div>
    <div class="tv-time" style="color:${color}"><span class="l">${lbl}</span>${v}</div>
    ${bar}</article>`;
}

/* TV: muestra solo las filas que caben enteras y resume el resto en "+N más".
   Como las bandejas van ordenadas por urgencia, lo que queda oculto es lo menos urgente. */
function fitList(el) {
  el.querySelector('.tv-more')?.remove();
  const rows = [...el.querySelectorAll('.tv-row')];
  rows.forEach(r => { r.hidden = false; });
  if (!rows.length) return;
  const bottom = el.getBoundingClientRect().bottom + 1;
  if (rows[rows.length - 1].getBoundingClientRect().bottom <= bottom) return;
  const more = document.createElement('div'); more.className = 'tv-more'; el.append(more);
  let n = 0;
  for (let i = rows.length - 1; i > 0; i--) {
    rows[i].hidden = true; n++;
    const late = rows.filter(r => r.hidden && r.dataset.late).length;
    more.textContent = `+${n} ticket${n > 1 ? 's' : ''} más${late ? ` · ${late} fuera de SLA` : ''}`;
    more.classList.toggle('late', !!late);
    if (more.getBoundingClientRect().bottom <= bottom) break;
  }
}
const fitLists = () => { if (TV) ['#waiting', '#assigned'].forEach(s => fitList($(s))); };

function renderTickets() {
  /* Orden por urgencia: llamada esperando primero, luego el que lleva más tiempo sin asignar */
  const w = TICKETS.filter(t => t.q === 'wait').sort((a, b) => (callWaitingOn(b) - callWaitingOn(a)) || (elapsed(b) - elapsed(a)));
  $('#waiting').innerHTML = w.length ? w.map(TV ? tvRow : waitingCard).join('') : `<div class="empty">${icon('check-circle', 26)}<span>Sin tickets en espera: todo está asignado.</span></div>`;
  const nWait = w.filter(callWaitingOn).length;
  $('#wait-pill').innerHTML = (nWait ? `<span class="count-pill"><i></i>${nWait} llamada${nWait > 1 ? 's' : ''} esperando</span>` : '') + latePill(w);
  /* Asignados: el que vence antes, arriba; los fuera de SLA quedan primero, en rojo */
  const asgList = TICKETS.filter(t => t.q === 'asg' || t.q === 'out').sort((a, b) => remaining(a) - remaining(b));
  $('#assigned').innerHTML = asgList.length ? asgList.map(TV ? tvRow : assignedCard).join('') : `<div class="empty">${icon('inbox', 26)}<span>Sin tickets asignados en curso.</span></div>`;
  $('#asg-pill').innerHTML = latePill(asgList);
  const hist = TICKETS.filter(t => t.q === 'hist');
  $('#history').innerHTML = hist.length ? hist.map(historyCard).join('') : `<div class="empty">${icon('history', 26)}<span>Todavía no hay tickets cerrados hoy.</span></div>`;
  outSig = TICKETS.filter(isLate).map(t => t.id).join();
  /* Contadores de cada bandeja */
  $('#wait-count').textContent = w.length;
  $('#asg-count').textContent = asgList.length;
  $('#hist-count').textContent = hist.length;
}

/* Detalle del ticket */
function openTicket(id) {
  const t = byId(id);
  openModal(`<div class="m-head">${icon('file', 26, 'var(--blue-support-500)')}<h3>${t.id} <small>· ${t.vno}</small></h3>${closeBtn()}</div>
    <div class="m-grid">
      <div style="display:flex;flex-direction:column;gap:18px">
        <div class="m-sec"><span class="label">Estado</span><div class="tags">${stTag(t.st)}${t.tipo ? tipoTag(t.tipo, t.reopenCount) : slaTag(t.slaTag)}</div></div>
        <div class="m-sec"><span class="label">Especialista</span><p>${t.esp ? t.esp.map(e => e.n + (e.m === 'call' ? ' (llamada)' : ' (ticket)')).join(' · ') : 'Sin asignar'}</p></div>
      </div>
      <div class="m-sec"><span class="label">Tiempo</span><b style="font-size:26px;font-variant-numeric:tabular-nums">${t.start ? mmss(elapsed(t)) : t.curso}</b></div>
    </div>
    <div class="m-foot"><button class="btn-sec" onclick="closeModal()">Cerrar</button>${t.q === 'hist' ? '' : isUnassigned(t)
      ? `<button class="btn-pri" onclick="openAssign('${t.id}','assign')">${icon('user-plus', 17)}Asignar ticket</button>`
      : `<button class="btn-pri" onclick="openAssign('${t.id}','reassign')">${icon('repeat', 17)}Reasignar</button>`}</div>`, 'sm');
}

/* =========================================================
   ASIGNAR / REASIGNAR (desde cualquier parte)
   ========================================================= */
let asg = { id: null, mode: 'reassign', pick: null, q: '', reason: '' };
function openAssign(id, mode) { asg = { id, mode, pick: null, q: '', reason: '' }; renderAssign(); }
/* Disponibles primero y, dentro de cada estado, el que tiene menos tickets */
const SPEC_ORDER = { disponible: 0, ocupado: 1, no_disponible: 2, desconectado: 3 };
const REASONS = ['Emergencia', 'Especialista no disponible / desconectado', 'Carga de trabajo', 'Error de asignación automática', 'Otro'];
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
    ${reassign ? `<div class="m-sec"><label class="label" for="motivo">Motivo de reasignación</label>
      <select class="select" id="motivo" required onchange="asg.reason=this.value;renderAssign()"><option value="" disabled ${asg.reason ? '' : 'selected'}>Selecciona un motivo</option>${REASONS.map(r => `<option ${asg.reason === r ? 'selected' : ''}>${r}</option>`).join('')}</select></div>` : ''}
    <div class="m-foot"><button class="btn-sec" onclick="closeModal()">Cancelar</button>
      <button class="btn-pri" ${asg.pick && (!reassign || asg.reason) ? '' : 'disabled'} onclick="confirmAssign()">${icon('check', 18)}${reassign ? 'Confirmar reasignación' : 'Asignar'}</button></div>`, 'sm');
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
const SPEC_STATES = {
  disponible:    { l: 'Disponibles',    i: 'users',   c: 'var(--text-success)',      cls: 't-green' },
  no_disponible: { l: 'No disponibles', i: 'pause',   c: 'var(--text-warning)',      cls: 't-amber' },
  ocupado:       { l: 'Ocupados',       i: 'monitor', c: 'var(--blue-support-500)',  cls: 't-blue' },
  desconectado:  { l: 'Desconectados',  i: 'user-x',  c: 'var(--text-tertiary)',     cls: '' },
};
function renderSpecs() {
  const n = SPECS.length, cnt = k => SPECS.filter(s => s.st === k).length;
  const pct = Math.round((cnt('disponible') + cnt('ocupado')) / n * 100);
  $('#specs').innerHTML = `<div class="metric-head"><div class="total"><span>Especialistas en total</span><b>${n}</b></div>
      <div class="breakdown"><div class="meter-row"><span>Disponibilidad</span><b>${pct}%</b></div>${peopleDots()}</div></div>
    <div class="tiles four">${Object.entries(SPEC_STATES).map(([k, s]) => `<button class="tile compact" onclick="openSpecState('${k}')"><span class="lbl"><i class="pdot ${k}" aria-hidden="true"></i>${s.l}</span><span class="val">${cnt(k)}</span></button>`).join('')}</div>`;
}
/* Un punto por especialista, del color de su estado (mismo orden y color que las tarjetas de abajo) */
function peopleDots() {
  const keys = Object.keys(SPEC_STATES);
  const list = [...SPECS].sort((a, b) => keys.indexOf(a.st) - keys.indexOf(b.st));
  const label = keys.map(k => `${SPECS.filter(s => s.st === k).length} ${SPEC_STATES[k].l.toLowerCase()}`).join(', ');
  return `<div class="pdots" role="img" aria-label="${label}">${list.map(s => `<i class="pdot ${s.st}" style="--c:${SPEC_STATES[s.st].c}" title="${s.name} · ${s.sub || SPEC_STATES[s.st].l.replace(/s$/, '')}"></i>`).join('')}</div>`;
}
function openSpecState(k) {
  const s = SPEC_STATES[k], list = SPECS.filter(x => x.st === k);
  const tag = x => k === 'disponible' ? `<span class="tag sla-in">${icon('check', 13)}Disponible</span>`
    : k === 'no_disponible' ? `<span class="tag" style="border-color:var(--border-warning);color:var(--text-warning)">${x.sub}</span>`
    : k === 'ocupado' ? `<span class="tag" style="border-color:var(--blue-support-400);color:var(--blue-support-500)">${icon(x.sub === 'En llamada' ? 'phone' : 'file', 13)}${x.sub}</span>`
    : `<span class="tag vno-tag">Desconectado</span>`;
  openModal(`<div class="m-head">${icon(s.i, 26, s.c)}<h3>Especialistas ${s.l.toLowerCase()}</h3>${closeBtn()}</div>
    <div class="people">${list.map(x => `<div class="row">${icon('user', 18, s.c)}${x.name}<span class="muted" style="font-size:12px;margin-left:14px">Tickets actuales: ${x.tickets}</span>${tag(x)}</div>`).join('') || '<div class="empty">Sin especialistas en este estado.</div>'}</div>`, 'sm');
}

/* Una tasa cruza su umbral (min o max de data.js) */
const rateBad = r => { const n = parseFloat(String(r.v).replace(',', '.')); return (r.min != null && n < r.min) || (r.max != null && n > r.max); };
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
        <span>${icon('phone-missed', 16, CALLS.abandonadas ? 'var(--icon-error)' : 'var(--icon-secondary)')}<b>${CALLS.abandonadas}</b> abandonada${CALLS.abandonadas === 1 ? '' : 's'}</span>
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
    <div class="m-sec"><span class="label">Qué mide</span><p>${r.d}</p></div>
    <div class="pending-note">${icon('info', 18)}<span>Las metas son provisorias: se confirman con Onnet.</span></div>`, 'sm');
}

/* Tabla de llamadas ingresadas por VNO */
function renderVno() {
  const tg = VNO.reduce((a, v) => a + v.g, 0), tc = VNO.reduce((a, v) => a + v.c, 0);
  $('#vno').innerHTML = `<table class="vno"><thead><tr><th>VNO</th><th>Gestión</th><th>Consulta</th><th>Total</th></tr></thead>
    <tbody>${VNO.map(v => `<tr><td>${v.n}</td><td><button class="badge-n" onclick="openVno('${v.n}','Gestión')">${v.g}</button></td><td><button class="badge-n" onclick="openVno('${v.n}','Consulta')">${v.c}</button></td><td><button class="badge-n" onclick="openVno('${v.n}','Total')">${v.g + v.c}</button></td></tr>`).join('')}</tbody>
    <tfoot><tr><td>TOTAL</td><td>${tg}</td><td>${tc}</td><td>${tg + tc}</td></tr></tfoot></table>`;
}
function openVno(n, kind) {
  const ids = ['17.672.439.132.352', '23.984.512.784.921', '09.345.672.198.445', '45.678.123.987.654', '12.345.678.901.234'];
  const hours = ['09:15', '10:30', '11:05', '12:20', '13:45'];
  const rows = ids.map((id, i) => { const tk = 'CS1284' + (6 + (i % 4)); return `<tr><td><b>${id}</b></td><td>${ddmm(new Date())} ${hours[i]}</td><td><button class="t-id" style="font-size:13px;font-weight:400" onclick="openTicket('${tk}')">${tk}</button></td><td style="text-align:right"><button class="btn-icon" title="Reasignar" aria-label="Reasignar ${tk}" onclick="openAssign('${tk}','reassign')">${icon('repeat', 15)}</button></td></tr>`; }).join('');
  openModal(`<div class="m-head">${icon('phone', 24, 'var(--blue-support-500)')}<h3>${n} <small>· tickets de ${kind === 'Total' ? 'gestión y consulta' : kind.toLowerCase()}</small></h3>${closeBtn()}</div>
    <div class="table-wrap"><table class="dtable"><thead><tr><th>ID llamada</th><th>Fecha y hora</th><th>N° de ticket</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`);
}

/* =========================================================
   MODAL / TOAST
   ========================================================= */
const closeBtn = () => `<button class="m-close" onclick="closeModal()" aria-label="Cerrar">${icon('x', 15)}</button>`;
let lastFocus = null;
const modalOpen = () => $('#overlay').classList.contains('open');
function openModal(html, size = '') {
  if (TV) return;   // la pantalla de pared no se opera: sin modales
  if (!modalOpen()) lastFocus = document.activeElement;
  const m = $('#modal'); m.className = 'modal ' + size; m.innerHTML = html; $('#overlay').classList.add('open');
  /* Nombre accesible del diálogo = su título; el fondo queda inerte mientras está abierto */
  const h = m.querySelector('h3, .as-title'); if (h) { h.id = 'm-title'; m.setAttribute('aria-labelledby', 'm-title'); }
  $('.shell').inert = true;
  if (!m.contains(document.activeElement)) m.querySelector('.m-close')?.focus();
}
function closeModal() {
  $('#overlay').classList.remove('open'); $('.shell').inert = false;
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
    <h5>Entrada de llamadas</h5>
    <label><input type="radio" name="rt" ${state.routing === 'smart' ? 'checked' : ''} onchange="state.routing='smart';renderAll()">Smart routing</label>
    <label><input type="radio" name="rt" ${state.routing === 'general' ? 'checked' : ''} onchange="state.routing='general';renderAll()">Cola general</label>
    <h5>Operación</h5>
    <label><input type="checkbox" ${state.manual ? 'checked' : ''} onchange="state.manual=this.checked;renderAll()">Modo manual activo</label>
    ${state.links.map((l, i) => `<label><input type="checkbox" ${l.up ? '' : 'checked'} onchange="setUp(state.links[${i}],!this.checked)">Caída: enlace ${l.name} (${l.role.toLowerCase()})</label>`).join('')}
    <label><input type="checkbox" ${state.apps.list[2].up ? '' : 'checked'} onchange="setUp(state.apps.list[2],!this.checked)">Caída: ${state.apps.list[2].n}</label>
    <label><input type="checkbox" ${!state.ivr ? 'checked' : ''} onchange="state.ivr=!this.checked;renderAll()">IVR caído</label>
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
      start: Date.now() - (0.5 + i * 0.6) * MIN, sla: SLA_MIN, call: 'none', ...(wait ? {} : { esp: [{ n: spec, m: 'ticket' }], origen: 'API' }) });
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
function renderAll() {
  const a = document.activeElement;
  const key = a && (a.getAttribute('onclick') || a.getAttribute('onchange'));
  const box = key && a.closest('[id]')?.id;
  renderBanners(); renderStatus(); renderKpis(); renderTickets(); renderSpecs(); renderCalls(); renderVno(); renderDemo();
  fitLists();
  if (box && !document.contains(a)) {
    const c = document.getElementById(box);
    const same = c && [c, ...c.querySelectorAll('[onclick],[onchange]')].find(e => (e.getAttribute('onclick') || e.getAttribute('onchange')) === key);
    same?.focus({ preventScroll: true });
  }
}

/* Cada segundo: contadores de tickets y barras de SLA */
let outSig = '';
function tick() {
  /* Un asignado que vence pasa solo a "fuera de SLA" */
  if (TICKETS.filter(isLate).map(t => t.id).join() !== outSig) { renderAll(); return; }
  TICKETS.forEach(t => {
    if (!t.start) return;
    const el = document.querySelector(`[data-el="${t.id}"]`); if (el) { el.textContent = mmss(elapsed(t)); if (isUnassigned(t)) el.style.color = timeColor(t); }
    const rm = document.querySelector(`[data-rem="${t.id}"]`); if (rm) { rm.textContent = mmss(remaining(t)); rm.style.color = timeColor(t); }
    const tr = document.querySelector(`[data-tr="${t.id}"]`); if (tr) tr.textContent = 'Transcurrido: ' + mmss(elapsed(t));
    const b = document.querySelector(`[data-bar="${t.id}"]`); if (b) { b.style.width = barPct(t) + '%'; if (t.q === 'asg' || isUnassigned(t)) b.style.background = timeColor(t); }
    document.querySelectorAll(`[data-cw="${t.id}"]`).forEach(cw => { cw.textContent = mmss(Date.now() - t.callSince); });
  });
  // Verificación de salud simulada cada 15 s (no re-dibuja: así no se pierde el foco)
  if (Date.now() - state.lastCheck > 15000) state.lastCheck = Date.now();
  // Llegada de datos simulada cada 5 s; si se corta, a los 30 s se avisa y las luces pasan a gris
  if (!state.feedDown && Date.now() - state.lastUpdate >= 5000) state.lastUpdate = Date.now();
  if (isStale() !== document.body.classList.contains('stale')) { document.body.classList.toggle('stale', isStale()); renderBanners(); fitLists(); }
}

/* El prototipo parte sin tickets fuera de SLA: los que se acercan al límite pasan solos a rojo.
   Los de ejemplo se pueden traer de vuelta desde Simular estados. */
toggleOutSla(true); setInterval(tick, 1000);
if (TV) { addEventListener('resize', fitLists); document.fonts?.ready.then(fitLists); }
