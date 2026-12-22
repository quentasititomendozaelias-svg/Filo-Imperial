import { BUSINESS_INFO, TIMEZONE, toIsoPotosi } from '../utils/scheduleUtils.js';

const WEBHOOK_URL = import.meta.env.VITE_MAKE_WEBHOOK_URL || '';
const TIMEOUT_MS = 8000;

function generateEventId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export async function notifyMakeWebhook(eventType, reserva, anterior = null) {
  if (!WEBHOOK_URL) {
    return { sent: false };
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const payload = {
    event_id: generateEventId(),
    event_type: eventType,
    timestamp: new Date().toISOString(),
    source: 'barberia-el-filo-imperial-web',
    negocio: {
      nombre: BUSINESS_INFO.nombre,
      direccion: BUSINESS_INFO.direccion,
      zona_horaria: TIMEZONE,
      nota_pago: BUSINESS_INFO.notaPago,
    },
    reserva: {
      codigo_reserva: reserva.codigo_reserva,
      estado: reserva.estado,
      servicio_slug: reserva.servicio?.slug || reserva.servicio_slug,
      servicio_nombre: reserva.servicio?.nombre || reserva.servicio_nombre,
      precio_bs: reserva.servicio?.precio_bs ?? reserva.precio_bs,
      duracion_min: reserva.servicio?.duracion_min ?? (reserva.bloques_requeridos || 1) * 60,
      bloques_requeridos: reserva.servicio?.bloques_requeridos ?? reserva.bloques_requeridos ?? 1,
      fecha: reserva.fecha,
      hora_inicio: reserva.hora_inicio,
      hora_fin: reserva.hora_fin,
      inicio_iso: toIsoPotosi(reserva.fecha, reserva.hora_inicio),
      fin_iso: toIsoPotosi(reserva.fecha, reserva.hora_fin),
      cliente_nombre: reserva.cliente_nombre,
      cliente_email: reserva.cliente_email,
      cliente_telefono: reserva.cliente_telefono || null,
      notas: reserva.notas || null,
      reprogramaciones_count: reserva.reprogramaciones_count || 0,
      motivo_cancelacion: reserva.motivo_cancelacion || null,
    },
    anterior: anterior || null,
    links: {
      gestionar_cita: `${origin}/?tab=gestionar&codigo=${encodeURIComponent(reserva.codigo_reserva)}`,
    },
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return { sent: res.ok };
  } catch {
    return { sent: false };
  } finally {
    clearTimeout(timer);
  }
}
