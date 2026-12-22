import React, { useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';

function formatTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function AudioPlayer({ isActive, onTogglePlay }) {
  const audioRef = useRef(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(60);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (isActive) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [isActive]);

  useEffect(() => {
    const el = audioRef.current;
    if (el) el.muted = muted;
  }, [muted]);

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="flex items-center gap-2 rounded-full border border-laton/30 bg-acero/90 px-3 py-1.5 text-xs">
      <audio
        ref={audioRef}
        src="/jingle.mp3"
        preload="none"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 60)}
        onEnded={() => onTogglePlay(false)}
      />

      <button
        type="button"
        onClick={() => onTogglePlay(!isActive)}
        aria-label={isActive ? 'Pausar jingle oficial' : 'Escuchar jingle oficial'}
        className="flex h-6 w-6 items-center justify-center rounded-full bg-laton text-carbon transition hover:brightness-110"
      >
        {isActive ? <Pause className="h-3.5 w-3.5" /> : <Play className="ml-0.5 h-3.5 w-3.5" />}
      </button>

      <div className="hidden items-center gap-2 sm:flex">
        <Music className="h-3.5 w-3.5 text-laton" />
        <span className="font-medium text-pergamino/90">Jingle</span>
        <div className="h-1 w-14 overflow-hidden rounded-full bg-pergamino/15">
          <div className="h-full bg-laton transition-all" style={{ width: `${progress}%` }} />
        </div>
        <span className="tabular-nums text-[11px] text-pergamino/70">
          {formatTime(currentTime)}/{formatTime(duration)}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setMuted((m) => !m)}
        aria-label={muted ? 'Activar sonido del jingle' : 'Silenciar jingle'}
        className="text-pergamino/75 transition hover:text-laton"
      >
        {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
