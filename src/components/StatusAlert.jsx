import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

const STYLES = {
  error: 'border-carmesi/70 bg-carmesi/15 text-pergamino',
  info: 'border-azul/80 bg-azul/25 text-pergamino',
  success: 'border-laton/70 bg-laton/15 text-pergamino',
};

const ICONS = {
  error: AlertCircle,
  info: Info,
  success: CheckCircle2,
};

export default function StatusAlert({ type = 'info', title, children, className = '' }) {
  const Icon = ICONS[type] || Info;
  return (
    <div
      role={type === 'error' ? 'alert' : 'status'}
      className={`flex items-start gap-3 rounded-lg border px-4 py-3 text-sm ${STYLES[type] || STYLES.info} ${className}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-laton" />
      <div className="space-y-1">
        {title && <p className="font-semibold text-pergamino">{title}</p>}
        <div className="text-pergamino/90">{children}</div>
      </div>
    </div>
  );
}
