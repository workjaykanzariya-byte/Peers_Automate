import React from 'react';
import { X } from 'lucide-react';

export const inputCls =
  'w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-slate-200 focus:outline-none focus:border-emerald-500';
export const btnPrimary =
  'inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white transition shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';
export const btnGhost =
  'inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition cursor-pointer disabled:opacity-50';
export const btnDanger =
  'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-500/20 transition cursor-pointer';

/** Turns whatever the API client throws into a readable string. */
export const errMsg = (e: any): string => {
  const m = e?.message ?? e;
  if (Array.isArray(m)) return m.join('; ');
  return typeof m === 'string' ? m : 'Something went wrong';
};

export const PageHeader: React.FC<{ icon?: React.ReactNode; title: string; subtitle?: string; actions?: React.ReactNode }> = ({
  icon,
  title,
  subtitle,
  actions,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
        {icon}
        {title}
      </h1>
      {subtitle && <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-3">{actions}</div>}
  </div>
);

export const Panel: React.FC<{ title?: string; hint?: string; actions?: React.ReactNode; children: React.ReactNode }> = ({
  title,
  hint,
  actions,
  children,
}) => (
  <div className="bg-white dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
    {(title || actions) && (
      <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
        <div>
          {title && <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">{title}</h3>}
          {hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
        </div>
        {actions}
      </div>
    )}
    <div className="p-5">{children}</div>
  </div>
);

export const Tabs: React.FC<{ tabs: { id: string; label: string }[]; active: string; onChange: (id: string) => void }> = ({
  tabs,
  active,
  onChange,
}) => (
  <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
    {tabs.map((t) => (
      <button
        key={t.id}
        onClick={() => onChange(t.id)}
        className={`px-4 py-2.5 text-xs font-bold transition border-b-2 -mb-px cursor-pointer ${
          active === t.id
            ? 'border-emerald-500 text-emerald-700 dark:text-emerald-400'
            : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
        }`}
      >
        {t.label}
      </button>
    ))}
  </div>
);

export const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label, hint, children }) => (
  <label className="block space-y-1">
    <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
  </label>
);

export const Modal: React.FC<{ title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }> = ({
  title,
  onClose,
  children,
  wide,
}) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs" role="dialog" aria-modal="true">
    <div className={`bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl w-full ${wide ? 'max-w-2xl' : 'max-w-lg'} p-6 space-y-4 max-h-[90vh] overflow-y-auto`}>
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
        <h3 className="font-extrabold text-slate-900 dark:text-white text-base">{title}</h3>
        <button onClick={onClose} aria-label="Close" className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer">
          <X className="w-4 h-4" />
        </button>
      </div>
      {children}
    </div>
  </div>
);

export const ErrorNote: React.FC<{ error?: any }> = ({ error }) =>
  error ? (
    <div className="text-xs rounded-xl border border-rose-200 dark:border-rose-500/20 bg-rose-50 dark:bg-rose-500/10 text-rose-700 dark:text-rose-300 px-3 py-2">
      {errMsg(error)}
    </div>
  ) : null;

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="py-10 text-center text-xs text-slate-500">{children}</div>
);

export const Pill: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color }) => (
  <span
    className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300"
    style={color ? { borderColor: color, color } : undefined}
  >
    {children}
  </span>
);
