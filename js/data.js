/* =========================================================
   DATOS DE EJEMPLO (mock)
   Todo lo de este archivo se reemplaza por las respuestas
   reales de la automatización / APIs. Los valores son
   consistentes entre sí para revisar la interfaz.
   ========================================================= */
const MIN = 60000;
const NOW0 = Date.now();
/* Hora de hoy (para datos de ejemplo) */
const hoyA = (h, m) => { const d = new Date(NOW0); d.setHours(h, m, 0, 0); return d.getTime(); };
const SLA_MIN = 10;
/* SLA por tipo. Un Devuelto vuelve a la bandeja con el SLA reiniciado: 20 min desde que se devuelve. */
const SLA_TIPO = { Devuelto: 20 };
const slaFor = tipo => SLA_TIPO[tipo] || SLA_MIN;

/* Estado operativo general */
const state = {
  manual: false,         // modo manual activo
  manualSince: null, manualBy: null, manualReason: null,
  /* Cambios de hoy en el modo manual (quién, cuándo y por qué).
     who = 'Tú' para los cambios hechos desde esta sesión */
  opLog: {
    manual: [
      { at: hoyA(7, 52), to: true, who: 'Supervisor de turno', reason: 'Prueba' },
      { at: hoyA(8, 4), to: false, who: 'Supervisor de turno' },
    ],
  },
  /* IVR, con dos alcances:
     line800 = la línea 800 recibe llamadas
     auto    = las llamadas entran por el automatismo (IVR); si cae, entran por línea directa (MicroSIP)
     resp = a quién corresponde la falla (por confirmar) · since = desde cuándo está en su estado actual */
  ivr: {
    line800: { up: true, resp: 'Onnet', since: NOW0 - 26 * 60 * MIN },
    auto:    { up: true, resp: 'Onnet', since: NOW0 - 26 * 60 * MIN },
  },
  /* Enlaces con la central: Movistar es el principal y GTD el respaldo.
     resp = a quién corresponde gestionar la falla (por confirmar) · latency = ms del último chequeo
     since = desde cuándo está en su estado actual */
  links: [
    { id: 'movistar', name: 'Movistar', role: 'Principal', resp: 'Inelcom', up: true, latency: 18, since: NOW0 - 26 * 60 * MIN },
    { id: 'gtd',      name: 'GTD',      role: 'Respaldo',  resp: 'Inelcom', up: true, latency: 31, since: NOW0 - 3.4 * 60 * MIN },
  ],
  /* Aplicaciones que usa la automatización. SON DE EJEMPLO ("Aplicación #N"):
     cuáles son, qué se monitorea y quién responde está por definir. */
  apps: { list: [
    { n: 'Aplicación #1', resp: 'Inelcom', up: true },
    { n: 'Aplicación #2', resp: 'Inelcom', up: true },
    { n: 'Aplicación #3', resp: 'Inelcom', up: true },
    { n: 'Aplicación #4', resp: 'Inelcom', up: true },
    { n: 'Aplicación #5', resp: 'Inelcom', up: true },
  ] },
  callWaiting: true,     // hay una llamada esperando en un ticket sin asignar
  lastCheck: Date.now(), // última verificación de salud
  lastUpdate: Date.now(), // última vez que llegaron datos de la API (si pasan 30 s sin datos, se avisa)
  /* Pasos del flujo de la automatización, en orden.
     owner = sistema dueño del paso; resp = a quién corresponde la falla (Onnet | Inelcom).
     Pasos, orden y responsables provisorios: se confirman con el flujo de Elvis. */
  steps: [
    { id: 'mail',  short: 'Correo',         name: 'Correo',                 sub: 'Lectura de buzón',        owner: 'Inelcom',   icon: 'mail',   resp: 'Inelcom', up: true },
    { id: 'rpa',   short: 'RPA',            name: 'RPA',                    sub: 'Robot de captura',        owner: 'Inelcom',   icon: 'bot',    resp: 'Inelcom', up: true },
    { id: 'gw',    short: 'Gateway',        name: 'Gateway Inelcom',        sub: 'Intermediación',          owner: 'Inelcom',   icon: 'server', resp: 'Inelcom', up: true },
    { id: 'apiq',  short: 'Onnet Consulta', name: 'API Onnet · Consulta',   sub: 'Consulta de ticket',      owner: 'Onnet',     icon: 'code',   resp: 'Onnet', up: true },
    { id: 'apid',  short: 'Disponibilidad', name: 'API Disponibilidad',     sub: 'Estado de especialistas', owner: 'U Contact', icon: 'headset', resp: 'Onnet', up: true },
    { id: 'motor', short: 'Asignador',      name: 'Motor de asignación',    sub: 'Reglas de reparto',       owner: 'Inelcom',   icon: 'share',  resp: 'Inelcom', up: true },
    { id: 'apia',  short: 'Onnet Registro', name: 'API Onnet · Asignación', sub: 'Escritura en ticket',     owner: 'Onnet',     icon: 'clip',   resp: 'Onnet', up: true },
  ]
};
state.steps.forEach(s => { s.downSince = null; });

/* Errores de ejemplo por paso (se reemplazan con el error real) */
const SAMPLE_ERR = {
  mail:  'IMAP: AUTHENTICATIONFAILED — credenciales rechazadas por el servidor',
  rpa:   'RPA-ERR-112: el robot no respondió al heartbeat (timeout 60s)',
  gw:    'HTTP 502 Bad Gateway — upstream sin respuesta',
  apiq:  'HTTP 503 Service Unavailable — GET /tickets/{id} (timeout 30s)',
  apid:  'HTTP 401 Unauthorized — token U Contact expirado',
  motor: 'Excepción no controlada: AssignmentEngine.pick() sin especialistas elegibles',
  apia:  'HTTP 500 Internal Server Error — PUT /tickets/{id}/assignee',
};

/* Especialistas.  st: disponible | ocupado | no_disponible | desconectado */
const SPECS = [
  { name: 'Camila Ruiz',     st: 'ocupado',       sub: 'En llamada',    tickets: 2, callMs: 10.5 * MIN },
  { name: 'Andrés Gómez',    st: 'ocupado',       sub: 'Ticket activo', tickets: 1 },
  { name: 'Lucía Martínez',  st: 'ocupado',       sub: 'En llamada',    tickets: 2, callMs: 4.2 * MIN },
  { name: 'Valentina Pérez', st: 'disponible',    tickets: 1 },
  { name: 'Juan Ruiz',       st: 'disponible',    tickets: 0 },
  { name: 'Felipe Ríos',     st: 'no_disponible', sub: 'Almuerzo', tickets: 1 },
  { name: 'Diego Sánchez',   st: 'desconectado',  tickets: 0 },
  { name: 'Santiago Torres',   st: 'ocupado',       sub: 'En llamada',    tickets: 1, callMs: 2.7 * MIN },
  { name: 'Cristóbal Pinto',   st: 'ocupado',       sub: 'Ticket activo', tickets: 2 },
  { name: 'Martina Soto',      st: 'disponible',    tickets: 0 },
  { name: 'Tomás Herrera',     st: 'ocupado',       sub: 'En llamada',    tickets: 1, callMs: 6.1 * MIN },
  { name: 'Isidora Fuentes',   st: 'disponible',    tickets: 1 },
  { name: 'Benjamín Rojas',    st: 'ocupado',       sub: 'Ticket activo', tickets: 2 },
  { name: 'Florencia Muñoz',   st: 'no_disponible', sub: 'Capacitación',  tickets: 0 },
  { name: 'Matías Contreras',  st: 'ocupado',       sub: 'En llamada',    tickets: 1, callMs: 1.4 * MIN },
  { name: 'Antonia Silva',     st: 'disponible',    tickets: 0 },
  { name: 'Joaquín Vargas',    st: 'desconectado',  tickets: 0 },
  { name: 'Catalina Reyes',    st: 'ocupado',       sub: 'Ticket activo', tickets: 1 },
  { name: 'Vicente Morales',   st: 'no_disponible', sub: 'Pausa',         tickets: 1 },
  { name: 'Josefa Castro',     st: 'ocupado',       sub: 'En llamada',    tickets: 2, callMs: 8.3 * MIN },
  { name: 'Nicolás Araya',     st: 'desconectado',  tickets: 0 },
  { name: 'Fernanda Díaz',     st: 'disponible',    tickets: 1 },
  { name: 'Sebastián Núñez',   st: 'desconectado',  tickets: 0 },
];
/* Desde cuándo está cada especialista en su estado actual (ejemplo; vendrá de U Contact).
   En llamada = lo que lleva la llamada; el resto, minutos de ejemplo por estado. */
const ST_MIN = { disponible: [2, 14], no_disponible: [6, 40], ocupado: [3, 22], desconectado: [50, 160] };
SPECS.forEach((s, i) => {
  const [a, b] = ST_MIN[s.st];
  s.since = NOW0 - (s.callMs || (a + (i * 7) % (b - a)) * MIN);
});

/* Detalle del día por especialista (pestaña Especialistas). Ejemplo: vendrá de U Contact.
   anexo = extensión SIP · dia = segundos acumulados hoy en cada estado, sin contar el tramo actual
   (ese se suma en vivo desde `since`) · llamadas / tickets atendidos hoy · vencidos = tickets que se le vencieron.
   Los desconectados van en cero. */
let SEED = 7;
const rnd = (min, max) => { SEED = (SEED * 9301 + 49297) % 233280; return Math.round(min + SEED / 233280 * (max - min)); };
SPECS.forEach((s, i) => {
  s.anexo = 'SIP/' + (5081 + i);
  const off = s.st === 'desconectado', m = (a, b) => off ? 0 : rnd(a * 60, b * 60);
  s.dia = { disp: m(10, 70), col: off || rnd(0, 1) ? m(25, 50) : 0, datos: m(3, 15), tick: m(5, 40), brk: m(4, 18), bano: m(3, 14), llam: m(20, 110) };
  s.llamadas = off ? 0 : rnd(8, 34); s.ticketsDia = off ? 0 : rnd(6, 30); s.vencidos = off ? 0 : [0, 0, 0, 0, 1, 2][rnd(0, 5)];
});

const yest  = new Date(NOW0 - 24 * 60 * MIN); yest.setHours(15, 20, 0, 0);
const yest2 = new Date(NOW0 - 24 * 60 * MIN); yest2.setHours(9, 42, 0, 0);
const HORA = 60 * MIN;

/* Modelo de ticket
   q           → cola: wait (en espera) | asg (asignado) | out (fuera de SLA) | hist (historial)
   st          → estado en la cola de espera: espera | curso
   start       → base del tiempo VISIBLE (se reinicia al reaperturar)
   originalAt  → fecha de ingreso original (se guarda, no se muestra como reloj)
   reopenCount → n° de reaperturas (3 o más: se muestra un aviso en el ticket)
   occasions   → ocasiones ANTERIORES a la actual (ingreso original y reaperturas previas),
                 con la hora y los especialistas que tomaron el ticket en cada una
   call        → none | waiting | active | alert | ended
   esp         → especialistas: m = 'call' (en llamada) | 'ticket' (dueño del ticket)
   origen      → API | manual
   Historial:  curso = duración (texto) · dur = duración en segundos · change = tiempo hasta el cambio de estado
               closedAt = hora de cierre                                  */
let TICKETS = [
  // En espera de asignar
  { id: 'CS12850', q: 'wait', st: 'espera', vno: 'Vtr', tipo: 'Nuevo', start: NOW0 - 7.5 * MIN, sla: SLA_MIN, call: 'waiting', callSince: NOW0 - 42000, caller: '+56 9 8123 4471' },
  { id: 'CS12851', q: 'wait', st: 'espera', vno: 'Vtr', tipo: 'Reaperturado', start: NOW0 - 1.5 * MIN, sla: SLA_MIN, call: 'none', originalAt: yest.getTime(), reopenCount: 1,
    occasions: [{ at: yest.getTime(), esp: ['Santiago Torres'] }] },
  { id: 'CS12852', q: 'wait', st: 'curso', vno: 'Telefónica', tipo: 'Devuelto', start: NOW0 - 6.6 * MIN, sla: slaFor('Devuelto'), call: 'active', esp: [{ n: 'Juan Ruiz', m: 'call' }], origen: 'API' },
  { id: 'CS12853', q: 'wait', st: 'curso', vno: 'Telefónica', tipo: 'Consulta', start: NOW0 - 6.6 * MIN, sla: SLA_MIN, call: 'ended', esp: [{ n: 'Felipe Ríos', m: 'call' }], origen: 'API' },
  // Asignados
  { id: 'CS12846', q: 'asg', vno: 'Vtr', tipo: 'Nuevo', start: NOW0 - 4.1 * MIN, sla: SLA_MIN, call: 'active', esp: [{ n: 'Camila Ruiz', m: 'call' }, { n: 'Camila Ruiz', m: 'ticket' }], origen: 'API', pendingChange: true },
  { id: 'CS12847', q: 'asg', vno: 'Telefónica', tipo: 'Consulta', start: NOW0 - 6.2 * MIN, sla: SLA_MIN, call: 'active', esp: [{ n: 'Camila Ruiz', m: 'call' }, { n: 'Andrés Gómez', m: 'ticket' }], origen: 'manual' },
  { id: 'CS12848', q: 'asg', vno: 'Entel', tipo: 'Reaperturado', start: NOW0 - 8.1 * MIN, sla: SLA_MIN, call: 'alert', esp: [{ n: 'Camila Ruiz', m: 'call' }, { n: 'Lucía Martínez', m: 'ticket' }], origen: 'API', originalAt: yest2.getTime(), reopenCount: 3,
    occasions: [{ at: yest2.getTime(), esp: ['Felipe Ríos'] }, { at: yest2.getTime() + 4.5 * HORA, esp: ['Diego Sánchez', 'Felipe Ríos'] }, { at: NOW0 - 2.2 * HORA, esp: ['Andrés Gómez'] }] },
  { id: 'CS12849', q: 'asg', vno: 'Vtr', tipo: 'Consulta', start: NOW0 - 5.4 * MIN, sla: SLA_MIN, call: 'ended', esp: [{ n: 'Valentina Pérez', m: 'ticket' }], origen: 'API' },
  // Fuera de SLA
  { id: 'CS12841', q: 'out', vno: 'Entel', tipo: 'Reaperturado', start: NOW0 - 28.7 * MIN, sla: SLA_MIN, call: 'alert', esp: [{ n: 'Camila Ruiz', m: 'call' }, { n: 'Lucía Martínez', m: 'ticket' }], origen: 'API', originalAt: yest.getTime(), reopenCount: 1,
    occasions: [{ at: yest.getTime(), esp: ['Valentina Pérez'] }] },
  { id: 'CS12842', q: 'out', vno: 'Entel', tipo: 'Nuevo', start: NOW0 - 28.7 * MIN, sla: SLA_MIN, call: 'alert', esp: [{ n: 'Lucía Martínez', m: 'call' }, { n: 'Lucía Martínez', m: 'ticket' }], origen: 'API' },
  // Historial
  { id: 'CS12838', q: 'hist', vno: 'Entel', tipo: 'Nuevo', slaTag: 'in', curso: '9:53', dur: 593, change: '5 min 12 seg', esp: [{ n: 'Santiago Torres', m: 'ticket' }], origen: 'API', call: 'ended', closedAt: NOW0 - 12 * MIN },
  { id: 'CS12839', q: 'hist', vno: 'Telefónica', tipo: 'Nuevo', slaTag: 'out', curso: '12:53', dur: 773, change: '4 min 43 seg', esp: [{ n: 'Diego Sánchez', m: 'ticket' }], origen: 'manual', call: 'ended', closedAt: NOW0 - 9 * MIN },
  { id: 'CS12840', q: 'hist', vno: 'Entel', tipo: 'Consulta', slaTag: 'in', curso: '8:12', dur: 492, change: '7 min 01 seg', esp: [{ n: 'Cristóbal Pinto', m: 'ticket' }], origen: 'manual', call: 'none', closedAt: NOW0 - 5 * MIN },
  { id: 'CS12835', q: 'hist', vno: 'Vtr', tipo: 'Consulta', slaTag: 'in', curso: '6:40', dur: 400, change: '3 min 20 seg', esp: [{ n: 'Camila Ruiz', m: 'ticket' }], origen: 'API', call: 'ended', closedAt: NOW0 - 19 * MIN },
  { id: 'CS12836', q: 'hist', vno: 'Vtr', tipo: 'Nuevo', slaTag: 'out', curso: '14:05', dur: 845, change: '9 min 48 seg', esp: [{ n: 'Andrés Gómez', m: 'ticket' }], origen: 'API', call: 'ended', closedAt: NOW0 - 17 * MIN },
  { id: 'CS12837', q: 'hist', vno: 'Telefónica', tipo: 'Devuelto', slaTag: 'in', curso: '7:31', dur: 451, change: '2 min 55 seg', esp: [{ n: 'Lucía Martínez', m: 'ticket' }], origen: 'manual', call: 'none', closedAt: NOW0 - 15 * MIN },
];

/* Historial de ejemplo: se completa hasta 138 tickets cerrados (lo mismo que el indicador "Tickets cerrados").
   Datos generados con semilla fija para que siempre se vean iguales. */
(function () {
  let seed = 11;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const dur = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
  const vnos = ['Vtr', 'Entel', 'Telefónica'], tipos = ['Nuevo', 'Nuevo', 'Consulta', 'Devuelto', 'Reaperturado'];
  const n0 = TICKETS.filter(t => t.q === 'hist').length;
  for (let i = 0; i < 138 - n0; i++) {
    const d = 180 + Math.floor(rnd() * 520), c = 60 + Math.floor(rnd() * 540);
    const vno = pick(vnos), tipo = pick(tipos);
    TICKETS.push({ id: 'CS' + (12834 - i), q: 'hist', vno, tipo, slaTag: d > slaFor(tipo) * 60 ? 'out' : 'in',
      curso: dur(d), dur: d, change: `${Math.floor(c / 60)} min ${String(c % 60).padStart(2, '0')} seg`,
      esp: [{ n: pick(SPECS).name, m: 'ticket' }], origen: rnd() < .8 ? 'API' : 'manual', call: rnd() < .7 ? 'ended' : 'none',
      closedAt: NOW0 - (21 + i * 3.5 + rnd() * 2) * MIN });
  }
})();

/* Métricas de llamadas de hoy.
   min / max = umbral: el indicador se pinta en rojo solo si lo cruza (umbrales provisorios, por confirmar) */
const CALLS = { atendidas: 20, abandonadas: 1 };
/* Una llamada en espera pasa a rojo después de este tiempo (s). Es el mismo umbral del nivel de servicio. */
const CALL_WAIT_S = 20;
const RATES = [
  { l: 'Nivel de servicio', i: 'headset',      c: 'var(--icon-secondary)', v: '98,6%', min: 90, d: 'Llamadas atendidas antes de 20 s de espera.' },
  { l: 'Resolución',        i: 'check-circle', c: 'var(--icon-secondary)', v: '92,9%', min: 80, d: 'Llamadas resueltas en el primer contacto.' },
  { l: 'Atención',          i: 'clip',         c: 'var(--icon-secondary)', v: '95,9%', min: 90, d: 'Llamadas atendidas sobre el total ofrecido.' },
  { l: 'Abandono',          i: 'phone-missed', c: 'var(--icon-secondary)', v: '2%',    max: 5,  d: 'Llamadas en que el cliente cortó antes de ser atendido.' },
];
