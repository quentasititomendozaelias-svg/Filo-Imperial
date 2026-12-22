import { supabase, isSupabaseConfigured } from './supabaseClient.js';
import { CLOSED_CATALOG } from '../utils/scheduleUtils.js';
import { normalizeCode, normalizeEmail } from '../utils/validators.js';

const NETWORK_ERROR = {
  ok: false,
  error: {
    code: 'NETWORK_ERROR',
    message: 'No pudimos conectarnos en este momento. Revisa tu conexión e intenta nuevamente.',
  },
};

const NOT_CONFIGURED_ERROR = {
  ok: false,
  error: {
    code: 'NETWORK_ERROR',
    message: 'El servicio de reservas aún no está conectado a Supabase. Configura las variables de entorno.',
  },
};

function sanitizeResult(data, error) {
  if (error) return NETWORK_ERROR;
  if (data && typeof data.ok === 'boolean') return data;
  return {
    ok: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Ocurrió un inconveniente temporal al procesar tu solicitud. Inténtalo de nuevo en unos momentos.',
    },
  };
}

export async function obtenerServicios() {
  if (!isSupabaseConfigured) return CLOSED_CATALOG;
  try {
    const { data, error } = await supabase
      .from('servicios')
      .select('slug, nombre, descripcion, precio_bs, duracion_min, bloques_requeridos, orden')
      .eq('activo', true)
      .order('orden', { ascending: true });
    if (error || !data || data.length === 0) return CLOSED_CATALOG;
    return data.map((s) => ({
      ...s,
      ultimo_inicio: s.bloques_requeridos === 2 ? '17:00' : '18:00',
    }));
  } catch {
    return CLOSED_CATALOG;
  }
}

export async function consultarDisponibilidad(fecha, servicioSlug) {
  if (!isSupabaseConfigured) return NOT_CONFIGURED_ERROR;
  try {
    const { data, error } = await supabase.rpc('consultar_disponibilidad', {
      p_fecha: fecha,
      p_servicio_slug: servicioSlug,
    });
    return sanitizeResult(data, error);
  } catch {
    return NETWORK_ERROR;
  }
}

export async function crearReserva({
  servicioSlug,
  fecha,
  horaInicio,
  nombre,
  email,
  telefono,
  notas,
}) {
  if (!isSupabaseConfigured) return NOT_CONFIGURED_ERROR;
  try {
    const { data, error } = await supabase.rpc('crear_reserva', {
      p_servicio_slug: servicioSlug,
      p_fecha: fecha,
      p_hora_inicio: horaInicio,
      p_cliente_nombre: String(nombre || '').trim(),
      p_cliente_email: normalizeEmail(email),
      p_cliente_telefono: String(telefono || '').trim() || null,
      p_notas: String(notas || '').trim() || null,
    });
    return sanitizeResult(data, error);
  } catch {
    return NETWORK_ERROR;
  }
}

export async function consultarReserva(codigo, email) {
  if (!isSupabaseConfigured) return NOT_CONFIGURED_ERROR;
  try {
    const { data, error } = await supabase.rpc('consultar_reserva', {
      p_codigo_reserva: normalizeCode(codigo),
      p_cliente_email: normalizeEmail(email),
    });
    return sanitizeResult(data, error);
  } catch {
    return NETWORK_ERROR;
  }
}

export async function reprogramarReserva({
  codigo,
  email,
  nuevaFecha,
  nuevaHoraInicio,
  nuevoServicioSlug = null,
}) {
  if (!isSupabaseConfigured) return NOT_CONFIGURED_ERROR;
  try {
    const { data, error } = await supabase.rpc('reprogramar_reserva', {
      p_codigo_reserva: normalizeCode(codigo),
      p_cliente_email: normalizeEmail(email),
      p_nueva_fecha: nuevaFecha,
      p_nueva_hora_inicio: nuevaHoraInicio,
      p_nuevo_servicio_slug: nuevoServicioSlug || null,
    });
    return sanitizeResult(data, error);
  } catch {
    return NETWORK_ERROR;
  }
}

export async function cancelarReserva({ codigo, email, motivo }) {
  if (!isSupabaseConfigured) return NOT_CONFIGURED_ERROR;
  try {
    const { data, error } = await supabase.rpc('cancelar_reserva', {
      p_codigo_reserva: normalizeCode(codigo),
      p_cliente_email: normalizeEmail(email),
      p_motivo: String(motivo || '').trim() || null,
    });
    return sanitizeResult(data, error);
  } catch {
    return NETWORK_ERROR;
  }
}
