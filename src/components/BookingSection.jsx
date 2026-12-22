import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Copy, Loader2 } from 'lucide-react';
import StatusAlert from './StatusAlert.jsx';
import { consultarDisponibilidad, crearReserva } from '../services/reservasService.js';
import { notifyMakeWebhook } from '../services/makeWebhookService.js';
import {
  formatBs,
  formatFechaLarga,
  getMaxBookableDate,
  getNextBookableDate,
  getServiceBySlug,
  getTodayPotosi,
  isSunday,
} from '../utils/scheduleUtils.js';
import { validateBookingForm } from '../utils/validators.js';

export default function BookingSection({
  services,
  prefill,
  onClearPrefill,
  onJumpToManage,
  onServiceChange,
}) {
  const [servicioSlug, setServicioSlug] = useState(prefill?.servicioSlug || 'corte-cabello');
  const [fecha, setFecha] = useState(prefill?.fecha || getNextBookableDate());
  const [horaInicio, setHoraInicio] = useState(prefill?.horaInicio || '');
  const [bloques, setBloques] = useState([]);
  const [cerrado, setCerrado] = useState(false);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [slotError, setSlotError] = useState('');

  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [telefono, setTelefono] = useState('');
  const [notas, setNotas] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [webhookSent, setWebhookSent] = useState(null);
  const [copied, setCopied] = useState(false);

  const selectedService =
    services.find((s) => s.slug === servicioSlug) || getServiceBySlug(servicioSlug);

  useEffect(() => {
    if (!prefill) return;
    if (prefill.servicioSlug) {
      setServicioSlug(prefill.servicioSlug);
      onServiceChange?.(prefill.servicioSlug);
    }
    if (prefill.fecha) setFecha(prefill.fecha);
    if (prefill.horaInicio) setHoraInicio(prefill.horaInicio);
    setConfirmation(null);
    onClearPrefill?.();
  }, [prefill, onClearPrefill, onServiceChange]);

  const loadAvailability = async (targetDate, targetSlug) => {
    if (!targetDate) return;
    if (isSunday(targetDate)) {
      setCerrado(true);
      setBloques([]);
      setHoraInicio('');
      setSlotError('');
      return;
    }
    setLoadingSlots(true);
    setSlotError('');
    setCerrado(false);
    const res = await consultarDisponibilidad(targetDate, targetSlug);
    setLoadingSlots(false);
    if (!res.ok) {
      setBloques([]);
      setSlotError(res.error.message);
      return;
    }
    setCerrado(Boolean(res.data.cerrado));
    setBloques(res.data.bloques || []);
    setHoraInicio((prev) => {
      if (!prev) return '';
      const stillFree = (res.data.bloques || []).some((b) => b.hora_inicio === prev && b.disponible);
      return stillFree ? prev : '';
    });
  };

  useEffect(() => {
    loadAvailability(fecha, servicioSlug);
  }, [fecha, servicioSlug]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    const validationMsg = validateBookingForm({
      nombre,
      email,
      telefono,
      notas,
      fecha,
      horaInicio,
    });
    if (validationMsg) {
      setFormError(validationMsg);
      return;
    }

    setSubmitting(true);
    const res = await crearReserva({
      servicioSlug,
      fecha,
      horaInicio,
      nombre,
      email,
      telefono,
      notas,
    });
    setSubmitting(false);

    if (!res.ok) {
      setFormError(res.error.message);
      if (res.error.code === 'SLOT_UNAVAILABLE' || res.error.code === 'PAST_TIME_SLOT') {
        loadAvailability(fecha, servicioSlug);
      }
      return;
    }

    setConfirmation(res.data);
    setWebhookSent(null);
    const hookResult = await notifyMakeWebhook('reserva.creada', res.data);
    setWebhookSent(hookResult.sent);
  };

  const handleCopyCode = async () => {
    if (!confirmation?.codigo_reserva) return;
    try {
      await navigator.clipboard.writeText(confirmation.codigo_reserva);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const resetForNewBooking = () => {
    setConfirmation(null);
    setWebhookSent(null);
    setHoraInicio('');
    setFormError('');
    loadAvailability(fecha, servicioSlug);
  };

  const selectedBlock = bloques.find((b) => b.hora_inicio === horaInicio);

  return (
    <section id="reservar" className="border-b border-laton/15 bg-carbon py-16">
      <div className="mx-auto max-w-4xl px-4">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-laton">
            Agenda en línea
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-pergamino sm:text-4xl">
            Reserva tu Sillón Exclusivo
          </h2>
        </div>

        <StatusAlert type="info" className="mb-8">
          Reserva 100 % gratuita en línea, sin tarjeta ni creación de cuenta. El pago se realiza
          presencialmente en el local (efectivo o transferencia QR).
        </StatusAlert>

        {confirmation ? (
          <div className="rounded-2xl border border-laton/60 bg-acero p-6 sm:p-8">
            <div className="flex flex-col items-center text-center">
              <CheckCircle2 className="h-12 w-12 text-laton" />
              <h3 className="mt-3 font-display text-2xl font-bold text-pergamino">
                ¡Cita confirmada!
              </h3>
              <p className="mt-1 text-sm text-pergamino/75">
                Guarda tu código para consultar, reprogramar o cancelar cuando lo necesites.
              </p>

              <div className="mt-5 flex items-center gap-3 rounded-xl border border-laton/50 bg-carbon px-5 py-3">
                <span className="tabular-nums text-2xl font-bold tracking-wider text-laton">
                  {confirmation.codigo_reserva}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1 rounded-md border border-laton/40 px-2.5 py-1 text-xs font-medium text-pergamino hover:bg-acero"
                >
                  <Copy className="h-3.5 w-3.5 text-laton" />
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>
            </div>

            <dl className="mt-6 grid gap-3 rounded-xl border border-pergamino/10 bg-carbon/60 p-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-pergamino/60">Servicio</dt>
                <dd className="font-medium text-pergamino">
                  {confirmation.servicio.nombre} ({formatBs(confirmation.servicio.precio_bs)})
                </dd>
              </div>
              <div>
                <dt className="text-pergamino/60">Fecha y horario</dt>
                <dd className="tabular-nums font-medium capitalize text-pergamino">
                  {formatFechaLarga(confirmation.fecha)} · {confirmation.hora_inicio}–
                  {confirmation.hora_fin}
                </dd>
              </div>
              <div>
                <dt className="text-pergamino/60">Dirección</dt>
                <dd className="font-medium text-pergamino">{confirmation.direccion}</dd>
              </div>
              <div>
                <dt className="text-pergamino/60">Pago en local</dt>
                <dd className="font-medium text-pergamino">Efectivo o transferencia QR</dd>
              </div>
            </dl>

            {webhookSent === true && (
              <StatusAlert type="success" className="mt-5">
                Hemos enviado los detalles de confirmación a <strong>{confirmation.cliente_email}</strong>.
              </StatusAlert>
            )}
            {webhookSent === false && (
              <StatusAlert type="info" className="mt-5">
                Tu cita quedó confirmada en nuestro sistema. Guarda tu código de reserva; el correo
                de aviso podría tardar unos minutos o no haberse podido enviar ahora.
              </StatusAlert>
            )}

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onJumpToManage?.(confirmation.codigo_reserva)}
                className="rounded-lg border border-laton/60 px-5 py-2.5 text-sm font-semibold text-pergamino hover:bg-carbon"
              >
                Gestionar esta cita
              </button>
              <button
                type="button"
                onClick={resetForNewBooking}
                className="rounded-lg bg-laton px-5 py-2.5 text-sm font-semibold text-carbon hover:brightness-110"
              >
                Agendar otra cita
              </button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-2xl border border-pergamino/10 bg-acero p-6 sm:p-8"
          >
            {/* 1. Servicio */}
            <div>
              <label className="mb-2 block text-sm font-semibold text-pergamino">
                1. Elige tu servicio
              </label>
              <div className="grid gap-3 sm:grid-cols-3">
                {services.map((s) => {
                  const active = s.slug === servicioSlug;
                  return (
                    <button
                      key={s.slug}
                      type="button"
                      onClick={() => {
                        setServicioSlug(s.slug);
                        onServiceChange?.(s.slug);
                      }}
                      className={`rounded-xl border px-3 py-3 text-left text-sm transition ${
                        active
                          ? 'border-laton bg-carbon text-pergamino'
                          : 'border-pergamino/15 bg-carbon/40 text-pergamino/80 hover:border-laton/40'
                      }`}
                    >
                      <p className="font-semibold">{s.nombre}</p>
                      <p className="mt-0.5 tabular-nums text-xs text-laton">
                        {formatBs(s.precio_bs)} ·{' '}
                        {s.bloques_requeridos === 2 ? '2 bloques consec.' : '1 h'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Fecha */}
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <label htmlFor="booking-date" className="mb-2 block text-sm font-semibold text-pergamino">
                  2. Fecha (Lunes a Sábado)
                </label>
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-laton" />
                  <input
                    id="booking-date"
                    type="date"
                    min={getTodayPotosi()}
                    max={getMaxBookableDate()}
                    value={fecha}
                    onChange={(e) => setFecha(e.target.value)}
                    className="w-full rounded-lg border border-pergamino/20 bg-carbon py-2.5 pl-10 pr-3 text-sm text-pergamino focus:border-laton focus:outline-none"
                  />
                </div>
                <p className="mt-1.5 text-xs capitalize text-pergamino/65">
                  {fecha ? formatFechaLarga(fecha) : 'Selecciona una fecha'}
                </p>
              </div>
            </div>

            {/* 3. Horarios */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-pergamino">
                  3. Horario disponible (America/La_Paz)
                </span>
                <span className="text-xs text-pergamino/65">
                  {selectedService.bloques_requeridos === 2
                    ? 'Requiere 2 bloques consecutivos (último inicio 17:00)'
                    : 'Bloques de 1 hora (último inicio 18:00)'}
                </span>
              </div>

              {cerrado ? (
                <StatusAlert type="error">
                  Los domingos permanecemos cerrados. Por favor elige una fecha de lunes a sábado.
                </StatusAlert>
              ) : slotError ? (
                <StatusAlert type="error">{slotError}</StatusAlert>
              ) : loadingSlots ? (
                <div className="flex items-center gap-2 py-4 text-sm text-pergamino/70">
                  <Loader2 className="h-4 w-4 animate-spin text-laton" />
                  Consultando disponibilidad real...
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                  {bloques.map((b) => {
                    const selected = horaInicio === b.hora_inicio;
                    return (
                      <button
                        key={b.hora_inicio}
                        type="button"
                        disabled={!b.disponible}
                        onClick={() => setHoraInicio(b.hora_inicio)}
                        className={`tabular-nums rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                          selected
                            ? 'border-laton bg-laton text-carbon font-semibold'
                            : b.disponible
                            ? 'border-pergamino/20 bg-carbon text-pergamino hover:border-laton'
                            : 'cursor-not-allowed border-carmesi/40 bg-carmesi/10 text-pergamino/40 line-through'
                        }`}
                      >
                        {b.hora_inicio}
                        {!b.disponible && (
                          <span className="block text-[10px] no-underline">
                            {b.estado === 'fuera_de_rango'
                              ? 'Solo 1 h'
                              : b.estado === 'pasado'
                              ? 'Pasado'
                              : 'Ocupado'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 4. Datos */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="cliente-nombre" className="mb-1.5 block text-sm font-medium text-pergamino">
                  Nombre completo *
                </label>
                <input
                  id="cliente-nombre"
                  type="text"
                  required
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Carlos Mamani"
                  className="w-full rounded-lg border border-pergamino/20 bg-carbon px-3.5 py-2.5 text-sm text-pergamino placeholder:text-pergamino/35 focus:border-laton focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cliente-email" className="mb-1.5 block text-sm font-medium text-pergamino">
                  Correo electrónico *
                </label>
                <input
                  id="cliente-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="carlos@ejemplo.com"
                  className="w-full rounded-lg border border-pergamino/20 bg-carbon px-3.5 py-2.5 text-sm text-pergamino placeholder:text-pergamino/35 focus:border-laton focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cliente-telefono" className="mb-1.5 block text-sm font-medium text-pergamino">
                  Teléfono / WhatsApp (opcional)
                </label>
                <input
                  id="cliente-telefono"
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="+591 71234567"
                  className="w-full rounded-lg border border-pergamino/20 bg-carbon px-3.5 py-2.5 text-sm text-pergamino placeholder:text-pergamino/35 focus:border-laton focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="cliente-notas" className="mb-1.5 block text-sm font-medium text-pergamino">
                  Notas o estilo preferido (opcional)
                </label>
                <input
                  id="cliente-notas"
                  type="text"
                  maxLength={300}
                  value={notas}
                  onChange={(e) => setNotas(e.target.value)}
                  placeholder="Ej. Fade bajo y barba perfilada"
                  className="w-full rounded-lg border border-pergamino/20 bg-carbon px-3.5 py-2.5 text-sm text-pergamino placeholder:text-pergamino/35 focus:border-laton focus:outline-none"
                />
              </div>
            </div>

            {formError && <StatusAlert type="error">{formError}</StatusAlert>}

            <div className="flex flex-col items-start justify-between gap-4 border-t border-pergamino/10 pt-5 sm:flex-row sm:items-center">
              <div className="text-sm text-pergamino/80">
                <span className="font-semibold text-pergamino">{selectedService.nombre}</span> ·{' '}
                <span className="tabular-nums text-laton">{formatBs(selectedService.precio_bs)}</span>
                {selectedBlock && (
                  <span className="tabular-nums text-pergamino/70">
                    {' '}
                    · {selectedBlock.hora_inicio}–{selectedBlock.hora_fin}
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting || cerrado}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-laton px-6 py-3 text-sm font-semibold text-carbon transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirmar reserva gratuita
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
