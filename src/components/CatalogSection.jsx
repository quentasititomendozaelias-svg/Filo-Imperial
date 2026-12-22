import React from 'react';
import { Check, Clock, Crown, Scissors, Sparkles } from 'lucide-react';
import { formatBs } from '../utils/scheduleUtils.js';

const ICONS = {
  'corte-cabello': Scissors,
  'arreglo-barba': Sparkles,
  'paquete-imperial': Crown,
};

export default function CatalogSection({ services, selectedSlug, onSelectService }) {
  return (
    <section id="servicios" className="border-b border-laton/15 bg-carbon py-16">
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-10 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-laton">
            Catálogo Oficial
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-pergamino sm:text-4xl">
            Nuestros Servicios
          </h2>
          <p className="mt-2 text-sm text-pergamino/70">
            Tarifas cerradas y transparentes · Pago presencial en local (efectivo o QR)
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {services.map((service) => {
            const Icon = ICONS[service.slug] || Scissors;
            const isImperial = service.slug === 'paquete-imperial';
            const isSelected = selectedSlug === service.slug;

            return (
              <article
                key={service.slug}
                className={`flex flex-col rounded-2xl border p-6 transition ${
                  isImperial
                    ? 'border-laton bg-acero shadow-lg shadow-laton/10'
                    : 'border-pergamino/10 bg-acero hover:border-laton/50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-laton/30 bg-carbon text-laton">
                    <Icon className="h-5 w-5" />
                  </span>
                  {isImperial && (
                    <span className="rounded-full bg-laton px-2.5 py-0.5 text-[11px] font-semibold text-carbon">
                      Más completo
                    </span>
                  )}
                </div>

                <h3 className="mt-5 font-display text-xl font-bold text-pergamino">
                  {service.nombre}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-pergamino/75">
                  {service.descripcion}
                </p>

                <div className="mt-6 flex items-baseline justify-between border-t border-pergamino/10 pt-4">
                  <span className="tabular-nums text-2xl font-bold text-laton">
                    {formatBs(service.precio_bs)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs text-pergamino/75">
                    <Clock className="h-3.5 w-3.5 text-laton" />
                    {service.bloques_requeridos === 2 ? '2 bloques consecutivos' : '1 hora (1 bloque)'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectService(service.slug)}
                  className={`mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
                    isImperial || isSelected
                      ? 'bg-laton text-carbon hover:brightness-110'
                      : 'border border-laton/50 text-pergamino hover:bg-carbon'
                  }`}
                >
                  {isSelected && <Check className="h-4 w-4" />}
                  {isSelected ? 'Seleccionado' : 'Elegir servicio'}
                </button>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
