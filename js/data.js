/* =========================================================
   DATOS DE EJEMPLO (mock)
   Todo lo de este archivo se reemplaza por las respuestas
   reales de la automatización / APIs. Los valores son
   consistentes entre sí para revisar la interfaz.
   ========================================================= */
const MIN = 60000;
const NOW0 = Date.now();
const SLA_MIN = 10;

/* Estado operativo general */
const state = {
  routing: 'smart',      // 'smart' | 'general'  (entrada de llamadas)
  manual: false,         // modo manual activo
  ivr: true,             // IVR operativo (false = se opera por MicroSIP)
  ivrResp: 'Onnet',      // responsable si el IVR cae (por confirmar)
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

const yest  = new Date(NOW0 - 24 * 60 * MIN); yest.setHours(15, 20, 0, 0);
const yest2 = new Date(NOW0 - 24 * 60 * MIN); yest2.setHours(9, 42, 0, 0);

/* Modelo de ticket
   q           → cola: wait (en espera) | asg (asignado) | out (fuera de SLA) | hist (historial)
   st          → estado en la cola de espera: espera | curso
   start       → base del tiempo VISIBLE (se reinicia al reaperturar)
   originalAt  → fecha de ingreso original (se guarda, no se muestra como reloj)
   reopenCount → n° de reaperturas
   call        → none | waiting | active | alert | ended
   esp         → especialistas: m = 'call' (en llamada) | 'ticket' (dueño del ticket)
   origen      → API | manual                                             */
let TICKETS = [
  // En espera de asignar
  { id: 'CS12850', q: 'wait', st: 'espera', vno: 'Vtr', tipo: 'Nuevo', start: NOW0 - 7.5 * MIN, sla: SLA_MIN, call: 'waiting', callSince: NOW0 - 42000, caller: '+56 9 8123 4471' },
  { id: 'CS12851', q: 'wait', st: 'espera', vno: 'Vtr', tipo: 'Reaperturado', start: NOW0 - 1.5 * MIN, sla: SLA_MIN, call: 'none', originalAt: yest.getTime(), reopenCount: 1 },
  { id: 'CS12852', q: 'wait', st: 'curso', vno: 'Telefónica', tipo: 'Devuelto', start: NOW0 - 6.6 * MIN, sla: SLA_MIN, call: 'active', esp: [{ n: 'Juan Ruiz', m: 'call' }], origen: 'API' },
  { id: 'CS12853', q: 'wait', st: 'curso', vno: 'Telefónica', tipo: 'Consulta', start: NOW0 - 6.6 * MIN, sla: SLA_MIN, call: 'ended', esp: [{ n: 'Felipe Ríos', m: 'call' }], origen: 'API' },
  // Asignados
  { id: 'CS12846', q: 'asg', vno: 'Vtr', tipo: 'Nuevo', start: NOW0 - 4.1 * MIN, sla: SLA_MIN, call: 'active', esp: [{ n: 'Camila Ruiz', m: 'call' }, { n: 'Camila Ruiz', m: 'ticket' }], origen: 'API', pendingChange: true },
  { id: 'CS12847', q: 'asg', vno: 'Telefónica', tipo: 'Consulta', start: NOW0 - 6.2 * MIN, sla: SLA_MIN, call: 'active', esp: [{ n: 'Camila Ruiz', m: 'call' }, { n: 'Andrés Gómez', m: 'ticket' }], origen: 'manual' },
  { id: 'CS12848', q: 'asg', vno: 'Entel', tipo: 'Reaperturado', start: NOW0 - 8.1 * MIN, sla: SLA_MIN, call: 'alert', esp: [{ n: 'Camila Ruiz', m: 'call' }, { n: 'Lucía Martínez', m: 'ticket' }], origen: 'API', originalAt: yest2.getTime(), reopenCount: 2 },
  { id: 'CS12849', q: 'asg', vno: 'Vtr', tipo: 'Consulta', start: NOW0 - 5.4 * MIN, sla: SLA_MIN, call: 'ended', esp: [{ n: 'Valentina Pérez', m: 'ticket' }], origen: 'API' },
  // Fuera de SLA
  { id: 'CS12841', q: 'out', vno: 'Entel', tipo: 'Reaperturado', start: NOW0 - 28.7 * MIN, sla: SLA_MIN, call: 'alert', esp: [{ n: 'Camila Ruiz', m: 'call' }, { n: 'Lucía Martínez', m: 'ticket' }], origen: 'API', originalAt: yest.getTime(), reopenCount: 1 },
  { id: 'CS12842', q: 'out', vno: 'Entel', tipo: 'Nuevo', start: NOW0 - 28.7 * MIN, sla: SLA_MIN, call: 'alert', esp: [{ n: 'Lucía Martínez', m: 'call' }, { n: 'Lucía Martínez', m: 'ticket' }], origen: 'API' },
  // Historial
  { id: 'CS12838', q: 'hist', vno: 'Entel', slaTag: 'in', curso: '9:53', change: '5 min 12 seg', esp: [{ n: 'Santiago Torres', m: 'ticket' }], origen: 'API', call: 'ended' },
  { id: 'CS12839', q: 'hist', vno: 'Telefónica', slaTag: 'out', curso: '12:53', change: '4 min 43 seg', esp: [{ n: 'Diego Sánchez', m: 'ticket' }], origen: 'manual', call: 'ended' },
  { id: 'CS12840', q: 'hist', vno: 'Entel', slaTag: 'in', curso: '8:12', change: '7 min 01 seg', esp: [{ n: 'Cristóbal Pinto', m: 'ticket' }], origen: 'manual', call: 'none' },
];

/* Llamadas ingresadas mediante ticket, por VNO (gestión / consulta) */
const VNO = [
  { n: 'ClaroVTR', g: 15, c: 15 },
  { n: 'TIGO', g: 1, c: 2 },
];

/* Métricas de llamadas de hoy.
   min / max = umbral: el indicador se pinta en rojo solo si lo cruza (umbrales provisorios, por confirmar) */
const CALLS = { atendidas: 20, abandonadas: 1 };
const RATES = [
  { l: 'Nivel de servicio', i: 'headset',      c: 'var(--icon-secondary)', v: '98,6%', min: 80, d: 'Llamadas atendidas dentro del umbral de espera definido.' },
  { l: 'Resolución',        i: 'check-circle', c: 'var(--icon-secondary)', v: '92,9%', min: 80, d: 'Llamadas resueltas en el primer contacto.' },
  { l: 'Atención',          i: 'clip',         c: 'var(--icon-secondary)', v: '95,9%', min: 90, d: 'Llamadas atendidas sobre el total ofrecido.' },
  { l: 'Abandono',          i: 'phone-missed', c: 'var(--icon-secondary)', v: '2%',    max: 5,  d: 'Llamadas en que el cliente cortó antes de ser atendido.' },
];
