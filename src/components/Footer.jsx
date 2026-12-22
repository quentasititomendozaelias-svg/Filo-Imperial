import React from 'react';
import { Clock, MapPin, Scissors, Wallet } from 'lucide-react';
import { BUSINESS_INFO } from '../utils/scheduleUtils.js';

export default function Footer() {
  return (
    <footer className="bg-carbon py-10 text-sm text-pergamino/70">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 sm:grid-cols-3">
        <div className="space-y-2">
          <p className="flex items-center gap-2 font-display text-lg font-bold text-pergamino">
            <Scissors className="h-4 w-4 text-laton" />
            {BUSINESS_INFO.nombre}
          </p>
          <p className="text-xs text-pergamino/60">
            Barbería boutique de sillón único en el corazón de Potosí.
          </p>
        </div>

        <div className="space-y-2 text-xs">
          <p className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-laton" />
            {BUSINESS_INFO.direccion}
          </p>
          <p className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-laton" />
            {BUSINESS_INFO.horario} (Domingos cerrado)
          </p>
        </div>

        <div className="space-y-2 text-xs">
          <p className="flex items-center gap-2">
            <Wallet className="h-4 w-4 shrink-0 text-laton" />
            {BUSINESS_INFO.notaPago}
          </p>
        </div>
      </div>
    </footer>
  );
}
