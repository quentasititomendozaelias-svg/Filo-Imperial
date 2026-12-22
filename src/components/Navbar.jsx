import React, { useState } from 'react';
import { Menu, Scissors, X } from 'lucide-react';
import AudioPlayer from './AudioPlayer.jsx';

const NAV_LINKS = [
  { href: '#inicio', label: 'Inicio' },
  { href: '#servicios', label: 'Servicios' },
  { href: '#reservar', label: 'Reservar' },
  { href: '#gestionar', label: 'Mi Cita' },
];

export default function Navbar({ jinglePlaying, onToggleJingle }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-laton/20 bg-carbon/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <a href="#inicio" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-laton/50 bg-acero text-laton">
            <Scissors className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <p className="font-display text-base font-bold tracking-wide text-pergamino">
              El Filo Imperial
            </p>
            <p className="text-[11px] text-pergamino/65">Potosí · Calle Hoyos #142</p>
          </div>
        </a>

        <nav className="hidden items-center gap-6 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-pergamino/80 transition hover:text-laton"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <AudioPlayer isActive={jinglePlaying} onTogglePlay={onToggleJingle} />
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Abrir menú"
            className="rounded-lg border border-laton/30 bg-acero p-2 text-pergamino md:hidden"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav className="border-t border-laton/15 bg-acero px-4 py-3 md:hidden">
          <div className="flex flex-col gap-2">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-md px-3 py-2 text-sm font-medium text-pergamino/90 hover:bg-carbon hover:text-laton"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
