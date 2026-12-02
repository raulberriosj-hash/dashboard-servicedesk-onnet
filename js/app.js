/* =========================================================
   Dashboard ServiceDesk · Onnet — lógica de interfaz
   Depende de js/data.js (datos de ejemplo).
   ========================================================= */

/* ---------- Helpers ---------- */
const $ = s => document.querySelector(s);
const icon = (name, size = 20, color = '', extra = '') =>
  `<svg class="ic" width="${size}" height="${size}" ${color ? `style="color:${color}"` : ''} aria-hidden="true" ${extra}><use href="#i-${name}"></use></svg>`;
const pad = n => String(n).padStart(2, '0');
const mmss = ms => { const neg = ms < 0; ms = Math.abs(ms); const s = Math.floor(ms / 1000); return (neg ? '-' : '') + Math.floor(s / 60) + ':' + pad(s % 60); };
const hhmm = d => pad(d.getHours()) + ':' + pad(d.getMinutes());
const ddmm = d => pad(d.getDate()) + '/' + pad(d.getMonth() + 1);
const timeStr = d => d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const byId = id => TICKETS.find(t => t.id === id);

const elapsed = t => Date.now() - t.start;
const remaining = t => t.sla * MIN - elapsed(t);
/* Color del tiempo restante: verde > 50% del SLA, naranjo 25–50%, rojo < 25% o vencido */
const timeColor = t => { const r = remaining(t) / (t.sla * MIN); return r < .25 ? 'var(--error-600)' : r < .5 ? 'var(--warning-600)' : 'var(--success-700)'; };
const isUnassigned = t => t.q === 'wait' && t.st === 'espera';
/* Hay una llamada esperando en algún ticket sin asignar */
const callWaitingNow = () => state.callWaiting && TICKETS.some(t => t.call === 'waiting');

/* ---------- Indicadores ---------- */
const KPIS = [
  { k: 'tpa', l: 'T. promedio de asignación', i: 'clock', c: 'var(--blue-support-500)', v: '4:30', d: 'Tiempo medio entre el ingreso del ticket y su asignación a un especialista (automática o manual), en la jornada.', f: t => t.q === 'asg' },
  { k: 'sla', l: 'Tickets dentro de SLA', i: 'check-circle', c: 'var(--text-success)', v: '6', d: 'Tickets atendidos antes de que venza su SLA.', f: t => t.q === 'asg' && remaining(t) > 0 },
  { k: 'res', l: 'Tickets resueltos', i: 'file', c: 'var(--text-success)', v: '20', d: 'Tickets marcados como resueltos hoy.', f: t => t.q === 'hist' },
  { k: 'asg', l: 'Tickets asignados', i: 'user', c: 'var(--corporate-700)', v: '19', d: 'Tickets con especialista asignado. Distingue asignación por API y manual.', f: t => t.q === 'asg' || t.q === 'out' },
  { k: 'esc', l: 'Tickets escalados', i: 'monitor', c: 'var(--support-600)', v: '0', d: 'Tickets derivados a otro nivel de soporte.', f: () => false },
  { k: 'esp', l: 'En espera de asignar', i: 'timer', c: 'var(--text-warning)', v: () => TICKETS.filter(isUnassigned).length, d: 'Tickets que aún no tienen especialista.', f: isUnassigned, flag: callWaitingNow },
  { k: 'pce', l: 'Pendientes cambio de estado', i: 'alert', c: 'var(--warning-600)', v: () => TICKETS.filter(t => t.pendingChange).length, d: 'Tickets asignados cuyo estado no se ha actualizado en el plazo esperado.', f: t => t.pendingChange },
  { k: 'ing', l: 'Tickets ingresados', i: 'history', c: 'var(--blue-support-500)', v: '20', d: 'Total de tickets que entraron hoy por cualquier canal.', f: t => t.q !== 'hist' && t.q !== 'off' },
  { k: 'cer', l: 'Tickets cerrados', i: 'phone', c: 'var(--text-tertiary)', v: '138', d: 'Tickets cerrados en el período.', f: t => t.q === 'hist' },
];
const anyDown = () => state.steps.some(s => !s.up);
const ALERTS = [
  { k: 'ven', l: 'Tickets vencidos', i: 'x-c', v: '0', d: 'Tickets cuyo plazo máximo de resolución expiró.', f: () => false },
  { k: 'api', l: 'Error API', i: 'monitor', v: () => state.steps.filter(s => !s.up && /api|gw/.test(s.id)).length, d: 'Pasos de API o gateway con error en este momento.', steps: s => /api|gw/.test(s.id) },
  { k: 'fal', l: 'Fallas asignación automática', i: 'user-x', v: () => anyDown() ? TICKETS.filter(isUnassigned).length : 0, d: 'Tickets que la automatización no pudo asignar y requieren acción manual.', f: t => anyDown() && isUnassigned(t) },
  { k: 'fsla', l: 'Fuera de SLA', i: 'clock', v: () => TICKETS.filter(t => t.q === 'out').length, d: 'Tickets que superaron su SLA y siguen abiertos.', f: t => t.q === 'out' },
];
const val = x => typeof x.v === 'function' ? x.v() : x.v;

/* =========================================================
   BANNERS
   ========================================================= */
function renderBanners() {
  const b = [];
  const down = state.steps.filter(s => !s.up);
  if (down.length) b.push(`<div class="banner red" role="alert">${icon('alert-c', 22)}<span class="grow"><b>Automatización interrumpida:</b> ${down.map(s => s.name).join(', ')} ${down.length > 1 ? 'están caídos' : 'está caído'}. Los tickets nuevos no se asignan automáticamente.</span><button onclick="openStep('${down[0].id}')">Ver qué hacer</button></div>`);
  if (state.manual) b.push(`<div class="banner amber" role="status">${icon('hand', 22)}<span class="grow"><b>Modo manual activo.</b> La asignación automática está detenida: los tickets se asignan desde este dashboard.</span></div>`);
  if (!state.ivr) b.push(`<div class="banner red" role="alert">${icon('phone-missed', 22)}<span class="grow"><b>IVR caído, operando por MicroSIP.</b> Las llamadas se atienden directamente por MicroSIP mientras el IVR no esté operativo.</span><button onclick="openOp('ivr')">Detalle</button></div>`);
  if (!state.enlace) b.push(`<div class="banner red" role="alert">${icon('network', 22)}<span class="grow"><b>Enlace caído.</b> Sin conectividad con la central.</span><button onclick="openOp('enlace')">Detalle</button></div>`);
  $('#banners').innerHTML = b.join('');
}

/* =========================================================
   1 · INTEGRIDAD DE LA AUTOMATIZACIÓN
   ========================================================= */
function renderIntegrity() {
  const up = state.steps.filter(s => s.up).length, n = state.steps.length;
  const ok = up === n;
  const head = `<div class="int-head">
      <div class="int-title">${icon('flow', 20, 'var(--blue-support-500)')}Integridad de la automatización
        <button class="info" title="Pasos y orden provisorios: el detalle se completa con el flujo de Elvis" aria-label="Ver detalle de la integridad" onclick="openGlobal()">${icon('info', 16)}</button></div>
      <button class="status ${ok ? 'ok' : 'down'}" onclick="openGlobal()" aria-label="Automatización ${ok ? 'operativa' : 'interrumpida'}: ${up} de ${n} pasos operativos">
        <span class="light" aria-hidden="true"></span>
        <span><strong>${ok ? 'Operativa' : 'Interrumpida'}</strong><small>${up}/${n} pasos · verif. ${timeStr(new Date(state.lastCheck))}</small></span>
      </button></div>`;
  const label = s => `${s.name} (${s.owner}): ${s.up ? '100%, operativo' : '0%, caído'}`;
  const body = `<div class="pipe-wrap"><div class="pipe">${state.steps.map((s, i) => `${i > 0 ? `<span class="link ${(!s.up || !state.steps[i - 1].up) ? 'broken' : ''}"></span>` : ''}
      <button class="node ${s.up ? '' : 'down'}" title="${label(s)}" aria-label="${label(s)}" onclick="openStep('${s.id}')">
        <span class="ico">${icon(s.up ? s.icon : 'alert-c', 17)}</span>
        <span class="tx"><span class="nm">${s.short}</span><span class="pc">${s.up ? 100 : 0}%${s.up ? '' : '<small>hace ' + mmss(Date.now() - s.downSince) + '</small>'}</span></span>
      </button>`).join('')}</div></div>`;
  $('#integrity').innerHTML = head + body;
}

function openStep(id) {
  const s = state.steps.find(x => x.id === id);
  const head = `<div class="m-head">${icon(s.icon, 26, s.up ? 'var(--success-600)' : 'var(--error-600)')}<h3>${s.name} <small>· ${s.sub}</small></h3>
    <span class="tag ${s.up ? 't-nuevo' : 't-dev'}">${s.up ? '100% · Operativo' : '0% · Caído'}</span>${closeBtn()}</div>`;
  const contact = `<div class="box" style="width:100%"><div class="contact"><div class="av">${icon('phone', 20)}</div><div><b>${s.owner}</b></div></div></div>`;
  let body;
  if (s.up) {
    body = `<div class="m-grid">
      <div class="box green"><span class="label">Estado</span><b style="color:var(--text-success);font-size:18px">Operando normalmente</b><span class="muted">Última verificación ${timeStr(new Date(state.lastCheck))}</span></div>
      <div class="m-sec"><span class="label">A quién contactar</span>${contact}</div></div>`;
  } else {
    body = `<div class="m-sec"><span class="label">Error reportado</span><code class="err">${SAMPLE_ERR[s.id]}</code></div>
    <div class="box red"><span class="label">Qué falló</span><b style="color:var(--text-error)">${s.name} no responde</b><span class="muted">Caído desde las ${hhmm(new Date(s.downSince))} (hace ${mmss(Date.now() - s.downSince)})</span></div>
    <div class="m-sec"><span class="label">A quién contactar</span>${contact}</div>`;
  }
  openModal(head + body, 'sm');
}

function openGlobal() {
  const rows = state.steps.map(s => `<tr class="clickable" onclick="openStep('${s.id}')"><td><b>${s.name}</b><br><small class="muted">${s.sub}</small></td><td>${s.owner}</td>
    <td><span class="tag ${s.up ? 't-nuevo' : 't-dev'}">${s.up ? '100%' : '0%'}</span></td><td>${s.up ? 'Operativo' : 'Caído desde ' + hhmm(new Date(s.downSince))}</td><td>${icon('chevron', 20, 'var(--icon-secondary)')}</td></tr>`).join('');
  openModal(`<div class="m-head">${icon('flow', 26, 'var(--blue-support-500)')}<h3>Integridad de la automatización</h3>${closeBtn()}</div>
    <p class="muted" style="font-size:14px">El flujo es secuencial: si un paso cae, la cadena se corta y la automatización queda <b>interrumpida</b> aunque el resto esté al 100%. El porcentaje global indica cuántos pasos siguen operativos.</p>
    <div class="pending-note">${icon('info', 18)}<span>Pasos y orden provisorios: el detalle de cada paso (errores, modo manual, contacto) se completa cuando Elvis comparta el flujo.</span></div>
    <div class="table-wrap"><table class="dtable"><thead><tr><th>Paso</th><th>Responsable</th><th>Estado</th><th>Detalle</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`);
}

/* =========================================================
   CENTRO DE OPERACIÓN (entrada de llamadas, modo manual, enlace, IVR)
   ========================================================= */
function renderOps() {
  const r = state.routing === 'smart';
  $('#ops').innerHTML = `
  <button class="op" onclick="openOp('routing')">
    <span class="op-h">${icon('fork', 19, 'var(--blue-support-500)')}Entrada de llamadas</span>
    <div class="seg"><span class="${!r ? 'on' : ''}">Cola general</span><span class="${r ? 'on' : ''}">Smart routing</span></div>
    <span class="op-sub">Las llamadas están entrando por <b>${r ? 'Smart routing' : 'Cola general'}</b>.</span>
  </button>
  <button class="op ${state.manual ? 'state-warn' : 'state-off'}" onclick="openOp('manual')">
    <span class="op-h">${icon('hand', 19, state.manual ? 'var(--warning-600)' : 'var(--icon-secondary)')}Modo manual</span>
    <span class="op-val">${icon(state.manual ? 'toggle-on' : 'toggle-off', 32)}${state.manual ? 'Activo' : 'Inactivo'}</span>
    <span class="op-sub">${state.manual ? 'La asignación automática está detenida.' : 'Los tickets se asignan automáticamente.'}</span>
  </button>
  <button class="op ${state.enlace ? 'state-ok' : 'state-down'}" onclick="openOp('enlace')">
    <span class="op-h">${icon('network', 19, state.enlace ? 'var(--success-600)' : 'var(--error-600)')}Enlace</span>
    <span class="op-val">${icon(state.enlace ? 'check-circle' : 'x-c', 22)}${state.enlace ? 'Operativo' : 'Caído'}</span>
    <span class="op-sub">Monitoreo independiente de la automatización.</span>
  </button>
  <button class="op ${state.ivr ? 'state-ok' : 'state-down'}" onclick="openOp('ivr')">
    <span class="op-h">${icon('dialpad', 19, state.ivr ? 'var(--success-600)' : 'var(--error-600)')}IVR</span>
    <span class="op-val">${icon(state.ivr ? 'check-circle' : 'x-c', 22)}${state.ivr ? 'Operativo' : 'Caído'}</span>
    ${state.ivr ? '<span class="op-sub">Las llamadas pasan por el IVR.</span>' : `<span class="microsip">${icon('phone', 14)}Operando por MicroSIP</span>`}
  </button>`;

  // Resumen en el header: el estado se ve sin abrir el panel
  const issues = !state.enlace || !state.ivr;
  const btn = $('#ops-btn');
  btn.className = 'ops-btn' + (issues ? ' alert' : '');
  btn.innerHTML = `${icon('sliders', 18, 'var(--blue-support-500)')}Operación<span class="sep"></span>
    <span class="route" title="Entrada de llamadas">${icon('fork', 15)}${r ? 'Smart routing' : 'Cola general'}</span><span class="sep"></span>
    <span class="ops-dots">
      <span title="Modo manual: ${state.manual ? 'activo' : 'inactivo'}"><i class="${state.manual ? 'warn' : 'off'}"></i>Manual</span>
      <span title="Enlace: ${state.enlace ? 'operativo' : 'caído'}"><i class="${state.enlace ? '' : 'down'}"></i>Enlace</span>
      <span title="IVR: ${state.ivr ? 'operativo' : 'caído (MicroSIP)'}"><i class="${state.ivr ? '' : 'down'}"></i>${state.ivr ? 'IVR' : 'MicroSIP'}</span>
    </span>${icon('chevron', 16, 'var(--icon-secondary)')}`;
}
function toggleDrawer(open) { $('#drawer').classList.toggle('open', open); $('#scrim').classList.toggle('open', open); }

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
  } else if (k === 'manual') {
    html = H('hand', 'Modo manual', state.manual ? 'var(--warning-600)' : 'var(--icon-secondary)') + `
      <div class="box ${state.manual ? 'amber' : ''}"><b style="font-size:18px;color:${state.manual ? 'var(--text-warning)' : 'var(--text-tertiary)'}">${state.manual ? 'Activo' : 'Inactivo'}</b>
      <span class="muted">${state.manual ? 'Activado a las 10:41. Mientras esté activo, cada ticket en espera debe asignarse con el botón “Asignar ticket”.' : 'La automatización está asignando los tickets. Si un paso del flujo cae, el detalle del paso indica si corresponde pasar a modo manual.'}</span></div>
      <div class="pending-note">${icon('lock', 18)}<span>Activar o desactivar el modo manual desde aquí no está contemplado por ahora; el dashboard solo informa el estado.</span></div>`;
  } else {
    const ok = k === 'ivr' ? state.ivr : state.enlace;
    const name = k === 'ivr' ? 'IVR' : 'Enlace';
    html = H(k === 'ivr' ? 'dialpad' : 'network', name, ok ? 'var(--success-600)' : 'var(--error-600)') + `
      <div class="m-grid">
        <div class="box ${ok ? 'green' : 'red'}"><span class="label">Estado</span><b style="font-size:18px;color:${ok ? 'var(--text-success)' : 'var(--text-error)'}">${ok ? 'Operativo' : 'Caído'}</b>
        ${!ok && k === 'ivr' ? `<span class="microsip">${icon('phone', 14)}Operando por MicroSIP</span>` : ''}</div>
        <div class="box"><span class="label">Alcance</span><span class="muted">${k === 'enlace' ? 'El enlace se monitorea aparte: no forma parte del flujo de la automatización.' : 'Si el IVR cae, las llamadas se atienden por MicroSIP hasta que se restablezca.'}</span></div>
      </div>
      <div class="pending-note">${icon('info', 18)}<span><b>Pendiente:</b> fuente del monitoreo (ping, SIP OPTIONS, API de la central) y contacto de escalamiento.</span></div>`;
  }
  openModal(html, 'sm');
}

/* =========================================================
   KPIs / ALERTAS (cada indicador abre su detalle)
   ========================================================= */
function renderKpis() {
  $('#kpis').innerHTML = KPIS.map(k => `<button class="tile compact" onclick="openIndicator('${k.k}')">
    ${k.flag && k.flag() ? '<i class="flag" title="Hay una llamada esperando"></i>' : ''}
    <span class="lbl">${icon(k.i, 20, k.c)}${k.l}</span><span class="val" style="color:${k.c}">${val(k)}</span></button>`).join('');
  $('#alerts').innerHTML = ALERTS.map(a => {
    const v = val(a);
    return `<button class="tile compact ${+v > 0 ? 't-red' : ''}" onclick="openIndicator('${a.k}')">
    <span class="lbl">${icon(a.i, 20, 'var(--error-600)')}${a.l}</span><span class="val" style="color:var(--text-error)">${v}</span></button>`;
  }).join('');
}

function ticketRows(list) {
  if (!list.length) return `<div class="empty">${icon('inbox', 26)}<span>Sin tickets en este indicador por ahora.</span></div>`;
  return `<div class="table-wrap"><table class="dtable"><thead><tr><th>ID</th><th>Especialista</th><th>VNO</th><th>Tipo</th><th>Tiempo</th><th></th></tr></thead><tbody>${list.map(t => `
    <tr><td><button class="t-id" style="font-size:14px" onclick="openTicket('${t.id}')">${t.id}</button></td>
    <td>${t.esp ? [...new Set(t.esp.map(e => e.n))].join(', ') : '<span class="s-no">Sin asignar</span>'}</td>
    <td>${t.vno}</td><td>${t.tipo ? tipoTag(t.tipo) : (t.slaTag ? slaTag(t.slaTag) : '')}</td>
    <td style="font-variant-numeric:tabular-nums;font-weight:700">${t.start ? mmss(elapsed(t)) : t.curso}</td>
    <td style="text-align:right">${actionBtn(t, true)}</td></tr>`).join('')}</tbody></table></div>`;
}

function openIndicator(k) {
  const x = KPIS.find(i => i.k === k) || ALERTS.find(i => i.k === k);
  const color = x.c || 'var(--text-error)';
  let extra = '';
  if (x.steps) {
    const st = state.steps.filter(x.steps);
    extra = `<div class="m-sec"><span class="label">Pasos de API monitoreados</span><div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr))">${st.map(s => `<button class="tile sm ${s.up ? 't-green' : 't-red'}" onclick="openStep('${s.id}')"><span class="lbl">${s.name}</span><span class="val" style="color:${s.up ? 'var(--text-success)' : 'var(--text-error)'}">${s.up ? '100%' : '0%'}</span></button>`).join('')}</div></div>`;
  }
  openModal(`<div class="m-head">${icon(x.i, 26, color)}<h3>${x.l}</h3>${closeBtn()}</div>
    ${extra}${x.f ? `<div class="m-sec"><span class="label">Tickets</span>${ticketRows(TICKETS.filter(x.f))}</div>` : ''}`);
}

/* =========================================================
   TICKETS
   ========================================================= */
const tipoTag = t => `<span class="tag ${{ Nuevo: 't-nuevo', Reaperturado: 't-reap', Devuelto: 't-dev', Consulta: 't-cons' }[t]}">${t}</span>`;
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
const reopenTag = t => t.reopenCount ? `<span class="tag reopen-n" title="Reaperturas">${icon('rotate', 12)}${t.reopenCount}</span>` : '';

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
  return `<span class="reopen-info" tabindex="0">${icon('rotate', 12)}Reabierto ${hhmm(new Date(t.start))} · Original ${ddmm(o)} ${hhmm(o)}
    <span class="pop">El tiempo visible vuelve a cero en cada reapertura. La fecha de ingreso original (${ddmm(o)} ${hhmm(o)}) y las ${t.reopenCount} reapertura(s) quedan registradas en el detalle del ticket.</span></span>`;
}
const barPct = t => Math.min(100, elapsed(t) / (t.sla * MIN) * 100);

function waitingCard(t) {
  const cw = t.call === 'waiting' && state.callWaiting;
  const wait = t.st === 'espera';
  return `<article class="ticket ${cw ? 'call-waiting' : ''}" id="tk-${t.id}">
    ${cw ? `<div class="callbar" role="status"><span class="ring-ic">${icon('phone-in', 17)}</span>Llamada esperando<span class="who">· ${t.caller}</span><span class="w" data-cw="${t.id}">${mmss(Date.now() - t.callSince)}</span></div>` : ''}
    <div class="t-top"><div class="t-info">
      <div class="tags">${phoneBox(t)}${espTags(t)}${stTag(t.st)}${vnoTag(t)}${tipoTag(t.tipo)}${reopenTag(t)}</div>
      <button class="t-id" onclick="openTicket('${t.id}')">${t.id} <small>${t.origen ? 'Asignado por ' + t.origen : 'Sin asignar'}</small></button></div>
      <div class="t-time"><div class="l">${wait ? 'Tiempo sin asignar' : 'Tiempo en curso'}</div><div class="v" data-el="${t.id}" style="color:${wait ? 'var(--text-warning)' : 'var(--text-tertiary)'}">${mmss(elapsed(t))}</div></div></div>
    ${wait ? `<div style="display:flex;flex-direction:column;gap:10px"><div class="bar"><i data-bar="${t.id}" style="width:${barPct(t)}%;background:var(--warning-400)"></i></div>
    <div class="t-foot"><span>${t.originalAt ? reopenLine(t) : icon('clock', 12) + 'Ingresó ' + hhmm(new Date(t.start))}</span>${footRight(t)}</div></div>` : `<div class="t-foot end">${footRight(t, false)}</div>`}
  </article>`;
}

function assignedCard(t) {
  const out = t.q === 'out';
  return `<article class="ticket ${out ? 'danger' : ''}" id="tk-${t.id}">
    ${t.pendingChange ? `<div style="display:flex"><span class="tag pending">${icon('clock', 13)}P. cambio de estado</span></div>` : ''}
    <div class="t-top"><div class="t-info">
      <div class="tags">${phoneBox(t)}${espTags(t)}${vnoTag(t)}${tipoTag(t.tipo)}${reopenTag(t)}</div>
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
    <div class="t-time"><div class="l">Tiempo en curso</div><div class="v" style="color:${out ? 'var(--text-error)' : 'var(--text-success)'}">${t.curso}</div></div></div>
    <div class="t-foot"><span>${icon('clock', 12)}Cambio de estado: ${t.change}</span>${footRight(t)}</div>
  </article>`;
}

function renderTickets() {
  const w = TICKETS.filter(t => t.q === 'wait').sort((a, b) => ((b.call === 'waiting' && state.callWaiting) - (a.call === 'waiting' && state.callWaiting)));
  $('#waiting').innerHTML = w.length ? w.map(waitingCard).join('') : `<div class="empty">No hay tickets en espera.</div>`;
  const nWait = w.filter(t => t.call === 'waiting' && state.callWaiting).length;
  $('#wait-pill').innerHTML = nWait ? `<span class="count-pill"><i></i>${nWait} llamada${nWait > 1 ? 's' : ''} esperando</span>` : '';
  const asgList = TICKETS.filter(t => t.q === 'asg');
  $('#assigned').innerHTML = asgList.length ? asgList.map(assignedCard).join('') : `<div class="empty">No hay tickets asignados.</div>`;
  const out = TICKETS.filter(t => t.q === 'out');
  $('#outsla-card').hidden = !out.length;
  $('#outsla').innerHTML = out.map(assignedCard).join('');
  $('#out-count').textContent = out.length;
  const hist = TICKETS.filter(t => t.q === 'hist');
  $('#history').innerHTML = hist.map(historyCard).join('');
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
        <div class="m-sec"><span class="label">Estado</span><div class="tags">${stTag(t.st)}${t.tipo ? tipoTag(t.tipo) : slaTag(t.slaTag)}${reopenTag(t)}</div></div>
        <div class="m-sec"><span class="label">Especialista</span><p>${t.esp ? t.esp.map(e => e.n + (e.m === 'call' ? ' (llamada)' : ' (ticket)')).join(' · ') : 'Sin asignar'}</p></div>
      </div>
      <div class="m-sec"><span class="label">Tiempo</span><b style="font-size:26px;font-variant-numeric:tabular-nums">${t.start ? mmss(elapsed(t)) : t.curso}</b></div>
    </div>
    <div class="m-foot"><button class="btn-sec" onclick="closeModal()">Cerrar</button>${isUnassigned(t)
      ? `<button class="btn-pri" onclick="openAssign('${t.id}','assign')">${icon('user-plus', 17)}Asignar ticket</button>`
      : `<button class="btn-pri" onclick="openAssign('${t.id}','reassign')">${icon('repeat', 17)}Reasignar</button>`}</div>`, 'sm');
}

/* =========================================================
   ASIGNAR / REASIGNAR (desde cualquier parte)
   ========================================================= */
let asg = { id: null, mode: 'reassign', pick: null, q: '' };
function openAssign(id, mode) { toggleDrawer(false); asg = { id, mode, pick: null, q: '' }; renderAssign(); }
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
  const specs = SPECS.filter(s => s.name.toLowerCase().includes(asg.q.toLowerCase()));
  const stLabel = s => ({ disponible: '<span class="s-ok">Disponible</span>', ocupado: `<span class="s-busy">${s.sub}</span>`, no_disponible: `<span class="s-no">${s.sub}</span>`, desconectado: '<span class="s-off">Desconectado</span>' }[s.st]);
  const timeL = isUnassigned(t) ? 'Tiempo sin asignar' : 'Tiempo restante';
  const timeV = t.start ? (t.q === 'wait' ? mmss(elapsed(t)) : mmss(remaining(t))) : t.curso;
  openModal(title + `
    <div class="as-ticket"><div class="t-top"><div class="t-info"><div class="tags">${stTag(t.st)}${vnoTag(t)}${t.tipo ? tipoTag(t.tipo) : ''}</div><b style="font-size:20px;line-height:28px">${t.id}</b></div>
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
      <select class="select" id="motivo"><option>Emergencia</option><option>Especialista no disponible / desconectado</option><option>Carga de trabajo</option><option>Error de asignación automática</option><option>Otro</option></select></div>` : ''}
    <div class="m-foot"><button class="btn-sec" onclick="closeModal()">Cancelar</button>
      <button class="btn-pri" ${asg.pick ? '' : 'disabled'} onclick="confirmAssign()">${icon('check', 18)}${reassign ? 'Confirmar reasignación' : 'Asignar'}</button></div>`, 'sm');
}
function randomPick() {
  const t = byId(asg.id), current = t.esp ? t.esp[t.esp.length - 1].n : null;
  const pool = SPECS.filter(s => s.st === 'disponible' && s.name !== current);
  asg.pick = pool[Math.floor(Math.random() * pool.length)]?.name || null; renderAssign();
}
function confirmAssign() {
  const t = byId(asg.id), prev = t.esp ? t.esp[t.esp.length - 1].n : null;
  t.esp = [{ n: asg.pick, m: 'ticket' }]; t.origen = 'manual';
  if (t.q === 'wait') {
    t.q = 'asg'; t.st = undefined;
    if (t.call === 'waiting') { t.call = 'active'; t.esp.unshift({ n: asg.pick, m: 'call' }); }
  }
  closeModal(); renderAll();
  toast(`${icon('check-circle', 20, 'var(--success-400)')}${t.id} ${prev ? `reasignado de ${prev} a` : 'asignado a'} <b>${asg.pick}</b>`);
  const el = document.getElementById('tk-' + t.id);
  if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.animate([{ boxShadow: '0 0 0 4px rgba(53,126,178,.6)' }, { boxShadow: '0 0 0 0 rgba(53,126,178,0)' }], { duration: 1600 }); }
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
  $('#specs').innerHTML = `<div class="metric-head"><div class="total"><span>Especialistas en turno</span><b>${n}</b></div>
      <div class="breakdown"><div class="meter-row"><span>Disponibilidad</span><b>${pct}%</b></div><div class="bar-a"><i style="width:${pct}%"></i></div></div></div>
    <div class="tiles four">${Object.entries(SPEC_STATES).map(([k, s]) => `<button class="tile compact ${s.cls}" onclick="openSpecState('${k}')"><span class="lbl">${icon(s.i, 20, s.c)}${s.l}</span><span class="val" style="color:${s.c}">${cnt(k)}</span></button>`).join('')}</div>`;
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

let CALL_TILES = [];
function renderCalls() {
  const esp = callWaitingNow() ? 1 : 0;
  CALL_TILES = [
    { k: 'at', l: 'Atendidas', i: 'check-circle', c: 'var(--text-success)', v: CALLS.atendidas },
    { k: 'es', l: 'En espera', i: 'timer', c: 'var(--text-warning)', v: esp },
    { k: 'ab', l: 'Abandonadas', i: 'phone-missed', c: 'var(--text-error)', v: CALLS.abandonadas },
  ];
  const total = CALLS.atendidas + esp + CALLS.abandonadas;
  const dotColor = { at: 'var(--success-500)', es: 'var(--warning-400)', ab: 'var(--error-500)' };
  $('#calls').innerHTML = `<div class="metric-head">
      <div class="total"><span>Total de llamadas</span><b>${total}</b></div>
      <div class="breakdown">
        <div class="split" role="img" aria-label="${CALL_TILES.map(c => c.v + ' ' + c.l.toLowerCase()).join(', ')}">${CALL_TILES.filter(c => c.v > 0).map(c => `<i style="flex:${c.v};background:${dotColor[c.k]}"></i>`).join('')}</div>
        <div class="legend">${CALL_TILES.map((c, i) => `<button onclick="openCallMetric('C',${i})"><span class="dot ${c.k === 'es' && esp ? 'breath' : ''}" style="background:${dotColor[c.k]}"></span>${c.l}<b>${c.v}</b></button>`).join('')}</div>
      </div>
    </div>
    <span class="sub-label">Indicadores de servicio</span>
    <div class="tiles four">${RATES.map((r, i) => `<button class="tile compact ${r.cls}" onclick="openCallMetric('R',${i})"><span class="lbl">${icon(r.i, 17, r.c)}${r.l}</span><span class="val" style="color:${r.c}">${r.v}</span></button>`).join('')}</div>`;
}
function openCallMetric(g, i) {
  const m = g === 'C' ? CALL_TILES[i] : RATES[i];
  const rows = [['08:00 – 09:00', 4], ['09:00 – 10:00', 7], ['10:00 – 11:00', 6], ['11:00 – ahora', 4]];
  const w = byId('CS12850');
  const waitingRow = (m.k === 'es' && callWaitingNow() && w && w.call === 'waiting') ? `<div class="box amber" style="flex-direction:row;align-items:center;gap:10px">${icon('phone-in', 20, 'var(--warning-600)')}<span><b>${w.caller}</b> esperando hace ${mmss(Date.now() - w.callSince)} · ticket <button class="t-id" style="font-size:14px" onclick="openTicket('CS12850')">CS12850</button></span></div>` : '';
  openModal(`<div class="m-head">${icon(m.i, 26, m.c)}<h3>${m.l} <small>· hoy</small></h3>${closeBtn()}</div>
    ${waitingRow}
    <table class="dtable"><thead><tr><th>Franja</th><th>Llamadas</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td></tr>`).join('')}</tbody></table>`, 'sm');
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
function openModal(html, size = '') {
  if (!$('#overlay').classList.contains('open')) lastFocus = document.activeElement;
  const m = $('#modal'); m.className = 'modal ' + size; m.innerHTML = html; $('#overlay').classList.add('open');
  if (!m.contains(document.activeElement)) m.querySelector('.m-close')?.focus();
}
function closeModal() { $('#overlay').classList.remove('open'); lastFocus?.focus?.(); }
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if ($('#overlay').classList.contains('open')) closeModal(); else toggleDrawer(false); } });
let toastTimer;
function toast(h) { const t = $('#toast'); t.innerHTML = h; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 3200); }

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
    <label><input type="checkbox" ${!state.enlace ? 'checked' : ''} onchange="state.enlace=!this.checked;renderAll()">Enlace caído</label>
    <label><input type="checkbox" ${!state.ivr ? 'checked' : ''} onchange="state.ivr=!this.checked;renderAll()">IVR caído</label>
    <label><input type="checkbox" ${state.callWaiting ? 'checked' : ''} onchange="state.callWaiting=this.checked;renderAll()">Llamada esperando en ticket</label>
    <h5>Tickets</h5>
    <label><input type="checkbox" ${TICKETS.some(t => t.q === 'out') ? '' : 'checked'} onchange="toggleOutSla(this.checked)">Sin llamadas fuera de SLA</label>
    <p class="note">Panel solo para revisar estados del prototipo; no forma parte del diseño.</p>`;
}
/* Oculta / restaura los tickets fuera de SLA de ejemplo */
function toggleOutSla(hide) {
  TICKETS.forEach(t => { if (hide && t.q === 'out') { t.q = 'off'; t._wasOut = true; } else if (!hide && t._wasOut) { t.q = 'out'; delete t._wasOut; } });
  renderAll();
}
function toggleStep(id, down) { const s = state.steps.find(x => x.id === id); s.up = !down; s.downSince = down ? Date.now() - 95000 : null; renderAll(); }

/* =========================================================
   CICLO
   ========================================================= */
function renderAll() { renderBanners(); renderIntegrity(); renderOps(); renderKpis(); renderTickets(); renderSpecs(); renderCalls(); renderVno(); renderDemo(); }

/* Cada segundo: contadores de tickets y barras de SLA */
function tick() {
  TICKETS.forEach(t => {
    if (!t.start) return;
    const el = document.querySelector(`[data-el="${t.id}"]`); if (el) el.textContent = mmss(elapsed(t));
    const rm = document.querySelector(`[data-rem="${t.id}"]`); if (rm) { rm.textContent = mmss(remaining(t)); rm.style.color = timeColor(t); }
    const tr = document.querySelector(`[data-tr="${t.id}"]`); if (tr) tr.textContent = 'Transcurrido: ' + mmss(elapsed(t));
    const b = document.querySelector(`[data-bar="${t.id}"]`); if (b) { b.style.width = barPct(t) + '%'; if (t.q === 'asg') b.style.background = timeColor(t); }
    const cw = document.querySelector(`[data-cw="${t.id}"]`); if (cw) cw.textContent = mmss(Date.now() - t.callSince);
  });
  // Verificación de salud simulada cada 15 s
  if (Date.now() - state.lastCheck > 15000) { state.lastCheck = Date.now(); renderIntegrity(); }
}

renderAll(); setInterval(tick, 1000);
