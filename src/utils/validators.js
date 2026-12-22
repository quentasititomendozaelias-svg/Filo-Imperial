const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CODE_RE = /^EFI-[A-HJ-NP-Z2-9]{6}$/;
const PHONE_RE = /^[0-9+\-\s]{7,20}$/;

export function normalizeCode(value) {
  return String(value || '').trim().toUpperCase();
}

export function normalizeEmail(value) {
  return String(value || '').trim().toLowerCase();
}

export function validateBookingForm({ nombre, email, telefono, notas, fecha, horaInicio }) {
  if (!fecha) return 'Por favor selecciona una fecha para tu cita.';
  if (!horaInicio) return 'Por favor selecciona un horario disponible.';

  const n = String(nombre || '').trim();
  if (n.length < 2 || n.length > 100) {
    return 'Ingresa tu nombre completo (entre 2 y 100 caracteres).';
  }

  const e = normalizeEmail(email);
  if (!EMAIL_RE.test(e) || e.length > 120) {
    return 'Ingresa un correo electrónico válido para recibir tu confirmación.';
  }

  const t = String(telefono || '').trim();
  if (t && !PHONE_RE.test(t)) {
    return 'El teléfono ingresado no tiene un formato válido.';
  }

  const no = String(notas || '').trim();
  if (no.length > 300) {
    return 'Las notas no pueden superar los 300 caracteres.';
  }

  return null;
}

export function validateLookupForm({ codigo, email }) {
  const c = normalizeCode(codigo);
  if (!CODE_RE.test(c)) {
    return 'Ingresa un código válido con el formato EFI-XXXXXX.';
  }
  const e = normalizeEmail(email);
  if (!EMAIL_RE.test(e)) {
    return 'Ingresa un correo electrónico válido.';
  }
  return null;
}
