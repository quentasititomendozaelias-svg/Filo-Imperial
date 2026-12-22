import React, { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import StatusAlert from './StatusAlert.jsx';
import {
  cancelarReserva,
  consultarDisponibilidad,
  consultarReserva,
  reprogramarReserva,
} from '../services/reservasService.js';
import { notifyMakeWebhook } from '../services/makeWebhookService.js';
import {
  formatBs,
  formatFechaLarga,
  getMaxBookableDate,
  getNextBookableDate,
  getTodayPotosi,
  isSunday,
} from '../utils/scheduleUtils.js';
import { normalizeCode, validateLookupForm } from '../utils/validators.js';

export default function ManageSection({ services, prefillCode }) {
  const [codigo, setCodigo] = useState(prefillCode || '');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reserva, setReserva] = useState(null);

  const [mode, setMode] = useState('view'); // 'view' | 'reschedule' | 'cancel'
  const [newServicioSlug, setNewServicioSlug] = useState('');
  const [newFecha, setNewFecha] = useState(getNextBookableDate());
  const [newHora, setNewHora] = useState('');
  const [newSlots, setNewSlots] = useState([]);
  const [loadingNewSlots, setLoadingNewSlots] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (prefillCode) setCodigo(normalizeCode(prefillCode));
  }, [prefillCode]);

  useEffect(() => {
    if (mode !== 'reschedule' || !newFecha || !newServicioSlug) return;
    if (isSunday(newFecha)) {
      setNewSlots([]);
      setNewHora('');
      return;
    }
    let active = true;
    setLoadingNewSlots(true);
    consultarDisponibilidad(newFecha, newServicioSlug).then((res) => {
      if (!active) return;
      setLoadingNewSlots(false);
      if (res.ok && !res.data.cerrado) {
        setNewSlots(res.data.bloques || []);
      } else {
        setNewSlots([]);
      }
    });
    return () => {
      active = false;
    };
  }, [mode, newFecha, newServicioSlug]);

  const handleLookup = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setMode('view');
    const msg = validateLookupForm({ codigo, email });
    if (msg) {
      setError(msg);
      return;
    }
    setLoading(true);
    const res = await consultarReserva(codigo, email);
    setLoading(false);
    if (!res.ok) {
      setReserva(null);
      setError(res.error.message);
      return;
    }
    setReserva(res.data);
    setNewServicioSlug(res.data.servicio.slug);
    setNewFecha(res.data.fecha);
    setNewHora('');
  };

  const handleReschedule = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (!newHora) {
      setError('Selecciona un nuevo horario disponible para reprogramar.');
      return;
    }
    setActionLoading(true);
    const res = await reprogramarReserva({
      codigo: reserva.codigo_reserva,
      email,
      nuevaFecha: newFecha,
      nuevaHoraInicio: newHora,
      nuevoServicioSlug: newServicioSlug,
    });
    setActionLoading(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setReserva(res.data);
    setMode('view');
    const hook = await notifyMakeWebhook('reserva.reprogramada', res.data, res.data.anterior);
    setNotice(
      hook.sent
        ? 'Tu cita fue reprogramada y enviamos la actualización a tu correo.'
        : 'Tu cita fue reprogramada en nuestro sistema. Guarda tu código para referencia.'
    );
  };

  const handleCancel = async (e) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setActionLoading(true);
    const res = await cancelarReserva({
      codigo: reserva.codigo_reserva,
      email,
      motivo,
    });
    setActionLoading(false);
    if (!res.ok) {
      setError(res.error.message);
      return;
    }
    setReserva(res.data);
    setMode('view');
    setMotivo('');
    const hook = await notifyMakeWebhook('reserva.cancelada', res.data);
    setNotice(
      hook.sent
        ? 'Tu cita fue cancelada, el horario quedó libre y enviamos confirmación a tu correo.'
        : 'Tu cita fue cancelada y el horario quedó libre en nuestro sistema.'
    );
  };

  return (
    <section id="gestionar" className="border-b border-laton/15 bg-carbon py-16">
      <div className="mx-auto max-w-4xl px-4">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-laton">
            Sin registro ni contraseñas
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-pergamino sm:text-4xl">
            Gestiona tu Reserva
          </h2>
          <p className="mt-2 text-sm text-pergamino/70">
            Consulta, reprograma o cancela ingresando tu código de reserva y correo electrónico.
          </p>
        </div>

        <form
          onSubmit={handleLookup}
          className="grid gap-4 rounded-2xl border border-pergamino/10 bg-acero p-6 sm:grid-cols-12"
        >
          <div className="sm:col-span-4">
            <label htmlFor="lookup-code" className="mb-1.5 block text-xs font-medium text-pergamino/80">
              Código de reserva
            </label>
            <input
              id="lookup-code"
              type="text"
              required
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              placeholder="EFI-XXXXXX"
              className="tabular-nums w-full rounded-lg border border-pergamino/20 bg-carbon px-3.5 py-2.5 text-sm uppercase text-pergamino placeholder:text-pergamino/35 focus:border-laton focus:outline-none"
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="lookup-email" className="mb-1.5 block text-xs font-medium text-pergamino/80">
              Correo electrónico
            </label>
            <input
              id="lookup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className="w-full rounded-lg border border-pergamino/20 bg-carbon px-3.5 py-2.5 text-sm text-pergamino placeholder:text-pergamino/35 focus:border-laton focus:outline-none"
            />
          </div>
          <div className="flex items-end sm:col-span-3">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-laton px-4 py-2.5 text-sm font-semibold text-carbon transition hover:brightness-110 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Buscar
            </button>
          </div>
        </form>

        {error && <StatusAlert type="error" className="mt-4">{error}</StatusAlert>}
        {notice && <StatusAlert type="success" className="mt-4">{notice}</StatusAlert>}

        {reserva && (
          <div className="mt-6 rounded-2xl border border-laton/40 bg-acero p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-pergamino/10 pb-4">
              <div>
                <p className="text-xs text-pergamino/60">Código</p>
                <p className="tabular-nums text-xl font-bold text-laton">{reserva.codigo_reserva}</p>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  reserva.estado === 'confirmada'
                    ? 'border-laton/60 bg-laton/15 text-laton'
                    : 'border-carmesi bg-carmesi/20 text-pergamino'
                }`}
              >
                {reserva.estado === 'confirmada' ? 'Confirmada' : 'Cancelada'}
              </span>
            </div>

            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-pergamino/60">Servicio</dt>
                <dd className="font-medium text-pergamino">
                  {reserva.servicio.nombre} ({formatBs(reserva.servicio.precio_bs)})
                </dd>
              </div>
              <div>
                <dt className="text-pergamino/60">Fecha y hora</dt>
                <dd className="tabular-nums font-medium capitalize text-pergamino">
                  {formatFechaLarga(reserva.fecha)} · {reserva.hora_inicio}–{reserva.hora_fin}
                </dd>
              </div>
              <div>
                <dt className="text-pergamino/60">Cliente</dt>
                <dd className="font-medium text-pergamino">{reserva.cliente_nombre}</dd>
              </div>
              <div>
                <dt className="text-pergamino/60">Pago</dt>
                <dd className="font-medium text-pergamino">Presencial (efectivo o QR)</dd>
              </div>
            </dl>

            {reserva.puede_modificar && mode === 'view' && (
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('reschedule');
                  }}
                  className="rounded-lg border border-laton/60 px-4 py-2 text-sm font-semibold text-pergamino hover:bg-carbon"
                >
                  Reprogramar cita
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('cancel');
                  }}
                  className="rounded-lg border border-carmesi bg-carmesi/20 px-4 py-2 text-sm font-semibold text-pergamino hover:bg-carmesi/35"
                >
                  Cancelar cita
                </button>
              </div>
            )}

            {mode === 'reschedule' && (
              <form onSubmit={handleReschedule} className="mt-6 space-y-4 border-t border-pergamino/10 pt-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-pergamino/80">
                      Servicio
                    </label>
                    <select
                      value={newServicioSlug}
                      onChange={(e) => {
                        setNewServicioSlug(e.target.value);
                        setNewHora('');
                      }}
                      className="w-full rounded-lg border border-pergamino/20 bg-carbon px-3 py-2 text-sm text-pergamino focus:border-laton focus:outline-none"
                    >
                      {services.map((s) => (
                        <option key={s.slug} value={s.slug}>
                          {s.nombre} ({formatBs(s.precio_bs)})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-pergamino/80">
                      Nueva fecha
                    </label>
                    <input
                      type="date"
                      min={getTodayPotosi()}
                      max={getMaxBookableDate()}
                      value={newFecha}
                      onChange={(e) => {
                        setNewFecha(e.target.value);
                        setNewHora('');
                      }}
                      className="w-full rounded-lg border border-pergamino/20 bg-carbon px-3 py-2 text-sm text-pergamino focus:border-laton focus:outline-none"
                    />
                  </div>
                </div>

                {isSunday(newFecha) ? (
                  <StatusAlert type="error">
                    Los domingos permanecemos cerrados. Elige de lunes a sábado.
                  </StatusAlert>
                ) : loadingNewSlots ? (
                  <p className="text-xs text-pergamino/70">Cargando horarios...</p>
                ) : (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {newSlots.map((b) => (
                      <button
                        key={b.hora_inicio}
                        type="button"
                        disabled={!b.disponible}
                        onClick={() => setNewHora(b.hora_inicio)}
                        className={`tabular-nums rounded-lg border px-2.5 py-2 text-xs font-medium ${
                          newHora === b.hora_inicio
                            ? 'border-laton bg-laton text-carbon font-semibold'
                            : b.disponible
                            ? 'border-pergamino/20 bg-carbon text-pergamino hover:border-laton'
                            : 'cursor-not-allowed border-carmesi/30 bg-carmesi/10 text-pergamino/40 line-through'
                        }`}
                      >
                        {b.hora_inicio}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="rounded-lg bg-laton px-4 py-2 text-sm font-semibold text-carbon hover:brightness-110 disabled:opacity-60"
                  >
                    {actionLoading ? 'Guardando...' : 'Confirmar cambio'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className="rounded-lg border border-pergamino/20 px-4 py-2 text-sm text-pergamino/80 hover:bg-carbon"
                  >
                    Volver
                  </button>
                </div>
              </form>
            )}

            {mode === 'cancel' && (
              <form onSubmit={handleCancel} className="mt-6 space-y-4 border-t border-pergamino/10 pt-5">
                <p className="text-sm text-pergamino/85">
                  ¿Confirmas que deseas cancelar tu cita? El horario quedará disponible para otro
                  cliente de inmediato.
                </p>
                <input
                  type="text"
                  maxLength={250}
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Motivo de cancelación (opcional)"
                  className="w-full rounded-lg border border-pergamino/20 bg-carbon px-3.5 py-2 text-sm text-pergamino placeholder:text-pergamino/35 focus:border-carmesi focus:outline-none"
                />
                <div className="flex flex-wrap gap-3">
                  <button
                    type="submit"
                    disabled={actionLoading}
                    className="rounded-lg bg-carmesi px-4 py-2 text-sm font-semibold text-pergamino hover:brightness-110 disabled:opacity-60"
                  >
                    {actionLoading ? 'Cancelando...' : 'Sí, cancelar cita'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('view')}
                    className="rounded-lg border border-pergamino/20 px-4 py-2 text-sm text-pergamino/80 hover:bg-carbon"
                  >
                    Conservar mi cita
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
