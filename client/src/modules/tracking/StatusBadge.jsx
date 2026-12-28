import { CheckCircle2, Clock, RotateCcw, PauseCircle, AlertCircle, CircleDashed } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext.jsx';

const STATUS_STYLE = {
  on_time: {
    icon: CheckCircle2,
    classes: 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40',
  },
  late: {
    icon: Clock,
    classes: 'bg-amber-500/20 text-amber-300 border-amber-400/40',
  },
  qada: {
    icon: RotateCcw,
    classes: 'bg-sky-500/20 text-sky-300 border-sky-400/40',
  },
  excused: {
    icon: PauseCircle,
    classes: 'bg-teal-500/20 text-teal-200 border-teal-400/40',
  },
  missed: {
    icon: AlertCircle,
    classes: 'bg-rose-500/15 text-rose-300 border-rose-400/35',
  },
  due: {
    icon: Clock,
    classes: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
  },
  upcoming: {
    icon: CircleDashed,
    classes: 'bg-emerald-950/60 text-emerald-200/80 border-emerald-700/40',
  },
  pending: {
    icon: CircleDashed,
    classes: 'bg-emerald-950/60 text-emerald-200/80 border-emerald-700/40',
  },
  not_due: {
    icon: CircleDashed,
    classes: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  },
};

export default function StatusBadge({ status }) {
  const { t } = useLanguage();
  const cfg = STATUS_STYLE[status] || STATUS_STYLE.pending;
  const Icon = cfg.icon;
  const label = t.statuses[status] || status;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.classes}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
