import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Clock, MapPin, Pause, Play, Volume2, VolumeX } from 'lucide-react';

export default function HeroSection({ videoSoundOn, onToggleVideoSound }) {
  const videoRef = useRef(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !videoSoundOn;
    if (videoSoundOn && paused) {
      v.play().catch(() => {});
      setPaused(false);
    }
  }, [videoSoundOn, paused]);

  const handleTogglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().catch(() => {});
      setPaused(false);
    } else {
      v.pause();
      setPaused(true);
    }
  };

  return (
    <section id="inicio" className="relative overflow-hidden border-b border-laton/15 bg-carbon">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-12 md:py-20">
        <div className="space-y-6 md:col-span-7">
          <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-azul bg-azul/30 px-3.5 py-1.5 text-xs font-medium text-pergamino/90">
            <MapPin className="h-3.5 w-3.5 text-laton" />
            <span>Potosí · Calle Hoyos #142</span>
            <span className="text-pergamino/40">|</span>
            <Clock className="h-3.5 w-3.5 text-laton" />
            <span>Lun–Sáb 09:00–19:00 · Sillón único</span>
          </div>

          <h1 className="font-display text-4xl font-bold leading-tight text-pergamino sm:text-5xl">
            El arte clásico del corte y la barba,{' '}
            <span className="text-laton">sin esperas</span> ni pagos anticipados.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-pergamino/75 sm:text-lg">
            Atención exclusiva de un maestro barbero en ambiente tranquilo con música seleccionada y
            café de cortesía. Reserva en línea 100 % gratis y paga en el local en efectivo o QR.
          </p>

          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href="#reservar"
              className="inline-flex items-center gap-2 rounded-lg bg-laton px-6 py-3 text-sm font-semibold text-carbon transition hover:brightness-110"
            >
              <Calendar className="h-4 w-4" />
              Reservar mi cita
            </a>
            <a
              href="#gestionar"
              className="inline-flex items-center gap-2 rounded-lg border border-laton/60 bg-transparent px-6 py-3 text-sm font-semibold text-pergamino transition hover:bg-acero"
            >
              Gestionar mi cita
            </a>
          </div>
        </div>

        <div className="flex justify-center md:col-span-5 md:justify-end">
          <div className="relative aspect-[9/16] w-full max-w-[290px] overflow-hidden rounded-2xl border border-laton/50 bg-acero shadow-2xl">
            <video
              ref={videoRef}
              src="/promo.mp4"
              muted={!videoSoundOn}
              loop
              autoPlay
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-carbon/90 to-transparent" />
            <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={paused ? 'Reproducir video promocional' : 'Pausar video promocional'}
                className="inline-flex items-center gap-1.5 rounded-full border border-laton/40 bg-carbon/85 px-3 py-1.5 text-xs font-medium text-pergamino backdrop-blur transition hover:border-laton"
              >
                {paused ? <Play className="h-3.5 w-3.5 text-laton" /> : <Pause className="h-3.5 w-3.5 text-laton" />}
                {paused ? 'Reproducir' : 'Pausa'}
              </button>
              <button
                type="button"
                onClick={() => onToggleVideoSound(!videoSoundOn)}
                aria-label={videoSoundOn ? 'Silenciar video' : 'Activar audio del video'}
                className="inline-flex items-center gap-1.5 rounded-full border border-laton/40 bg-carbon/85 px-3 py-1.5 text-xs font-medium text-pergamino backdrop-blur transition hover:border-laton"
              >
                {videoSoundOn ? (
                  <Volume2 className="h-3.5 w-3.5 text-laton" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5 text-pergamino/70" />
                )}
                {videoSoundOn ? 'Con audio' : 'Silenciado'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
