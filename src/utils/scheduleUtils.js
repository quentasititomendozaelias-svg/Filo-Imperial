export const TIMEZONE = 'America/La_Paz';

export const BUSINESS_INFO = {
  nombre: 'Barbería El Filo Imperial',
  direccion: 'Calle Hoyos #142, Centro Histórico, Potosí, Bolivia',
  horario: 'Lunes a sábado, 09:00 a 19:00 hrs',
  notaPago: 'Pago presencial en local (efectivo o transferencia QR). Sin pago anticipado.',
};

export const CLOSED_CATALOG = [
  {
    slug: 'corte-cabello',
    nombre: 'Corte de cabello',
    descripcion: 'Corte clásico a tijera o degradados (fades)',
    precio_bs: 35,
    duracion_min: 60,
    bloques_requeridos: 1,
    ultimo_inicio: '18:00',
  },
  {
    slug: 'arreglo-barba',
    nombre: 'Arreglo y ritual de barba',
    descripcion: 'Navaja libre, toalla caliente, vapor de ozono y aceites naturales',
    precio_bs: 30,
    duracion_min: 60,
    bloques_requeridos: 1,
    ultimo_inicio: '18:00',
  },
  {
    slug: 'paquete-imperial',
    nombre: 'Paquete Imperial',
    descripcion: 'Cuidado integral (corte + ritual de barba)',
    precio_bs: 60,
    duracion_min: 120,
    bloques_requeridos: 2,
    ultimo_inicio: '17:00',
  },
];

export function getTodayPotosi() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export function getNextBookableDate() {
  const today = getTodayPotosi();
  return isSunday(today) ? addDays(today, 1) : today;
}

export function getMaxBookableDate() {
  return addDays(getTodayPotosi(), 60);
}

export function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

export function isSunday(dateStr) {
  if (!dateStr) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCDay() === 0;
}

export function formatFechaLarga(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return new Intl.DateTimeFormat('es-BO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: TIMEZONE,
  }).format(dt);
}

export function formatBs(amount) {
  return `${amount} Bs`;
}

export function toIsoPotosi(fecha, hora) {
  return `${fecha}T${hora}:00-04:00`;
}

export function getServiceBySlug(slug) {
  return CLOSED_CATALOG.find((s) => s.slug === slug) || CLOSED_CATALOG[0];
}
