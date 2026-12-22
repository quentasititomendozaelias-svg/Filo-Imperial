import React, { useState } from 'react';
import { ExternalLink, GraduationCap } from 'lucide-react';

export default function DeveloperProfile() {
  const [imgError, setImgError] = useState(false);

  return (
    <section className="border-b border-laton/15 bg-carbon py-14">
      <div className="mx-auto max-w-4xl px-4">
        <p className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.2em] text-laton">
          Acerca del Desarrollador
        </p>

        <div className="flex flex-col items-center gap-6 rounded-2xl border border-laton/40 bg-acero p-6 text-center sm:flex-row sm:p-8 sm:text-left">
          <div className="h-28 w-28 shrink-0 overflow-hidden rounded-full border-2 border-laton bg-carbon">
            {imgError ? (
              <div className="flex h-full w-full items-center justify-center font-display text-2xl font-bold text-laton">
                EQ
              </div>
            ) : (
              <img
                src="/desarrollador.jpeg"
                alt="Retrato formal de Elias Quentasi Tito Mendoza"
                onError={() => setImgError(true)}
                className="h-full w-full object-cover object-top"
              />
            )}
          </div>

          <div className="space-y-2">
            <h3 className="font-display text-2xl font-bold text-pergamino">
              Elias Quentasi Tito Mendoza
            </h3>
            <p className="inline-flex items-center justify-center gap-2 text-sm text-pergamino/80 sm:justify-start">
              <GraduationCap className="h-4 w-4 shrink-0 text-laton" />
              <span>
                Estudiante de Ingeniería de Sistemas — Universidad Privada Domingo Savio (UPDS),
                Sede Potosí
              </span>
            </p>
            <p className="text-xs text-pergamino/65">
              Diseño y desarrollo web · Barbería El Filo Imperial
            </p>
            <div className="pt-2">
              <a
                href="https://www.linkedin.com/in/elias-quentasi-tito-mendoza"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-laton/60 px-4 py-2 text-xs font-semibold text-laton transition hover:bg-laton hover:text-carbon"
              >
                <span>Perfil en LinkedIn</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
