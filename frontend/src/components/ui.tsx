import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  RefreshCw,
  ShieldCheck,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { ReactNode, useEffect } from 'react';
import { SOURCE_LABEL, SOURCE_STYLE, initials, titleCase } from '../utils/format';

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}

/* ---------------------------------- Brand ---------------------------------- */
export function ShieldMark({ size = 36, className = '' }: { size?: number; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-[0_8px_24px_-8px_rgba(139,92,246,0.9)]',
        className,
      )}
      style={{ width: size, height: size }}
    >
      <ShieldCheck size={Math.round(size * 0.58)} strokeWidth={2.4} />
    </span>
  );
}

export function Logo({ compact = false, size = 36 }: { compact?: boolean; size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <ShieldMark size={size} />
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-extrabold tracking-tight text-white">
            SkillProof <span className="text-brand-300">AI</span>
          </span>
          <span className="block text-[10px] font-medium tracking-wide text-slate-400">Hire the Work, Not the Name.</span>
        </span>
      )}
    </span>
  );
}

/* --------------------------------- Buttons --------------------------------- */
type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  icon?: ReactNode;
}

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  icon,
  children,
  className,
  disabled,
  type = 'button',
  ...props
}: ButtonProps) {
  const base =
    variant === 'primary'
      ? 'btn-primary'
      : variant === 'secondary'
        ? 'btn-secondary'
        : variant === 'danger'
          ? 'btn-danger'
          : 'btn-ghost';
  const sizing = size === 'sm' ? 'px-3 py-1.5 text-xs rounded-lg' : size === 'lg' ? 'px-5 py-3 text-sm' : '';
  return (
    <button type={type} className={cn(base, sizing, className)} disabled={disabled || loading} {...props}>
      {loading ? <Loader2 size={16} className="animate-spin" /> : icon}
      {children}
    </button>
  );
}

/* ---------------------------------- Cards ---------------------------------- */
export function Card({ children, className = '', hover = false }: { children: ReactNode; className?: string; hover?: boolean }) {
  return <div className={cn('card', hover && 'card-hover', className)}>{children}</div>;
}

export function SectionTitle({
  title,
  description,
  action,
  className = '',
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-end justify-between gap-3', className)}>
      <div>
        <h2 className="text-base font-bold text-white">{title}</h2>
        {description && <p className="mt-1 text-sm leading-relaxed text-slate-400">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-3xl">
        {eyebrow && <p className="section-eyebrow mb-2">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-[28px]">{title}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* --------------------------------- Badges ---------------------------------- */
export function Badge({
  children,
  tone = 'slate',
  className = '',
}: {
  children: ReactNode;
  tone?: 'slate' | 'violet' | 'emerald' | 'sky' | 'amber' | 'rose';
  className?: string;
}) {
  const tones: Record<string, string> = {
    slate: 'border-white/10 bg-white/[0.05] text-slate-300',
    violet: 'border-brand-500/35 bg-brand-500/15 text-brand-300',
    emerald: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    sky: 'border-sky-500/30 bg-sky-500/10 text-sky-300',
    amber: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    rose: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
  };
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none', tones[tone], className)}>
      {children}
    </span>
  );
}

export function SourceBadge({ source, className = '' }: { source: string; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none',
        SOURCE_STYLE[source] || SOURCE_STYLE.SELF_REPORTED,
        className,
      )}
    >
      {SOURCE_LABEL[source] || titleCase(source)}
    </span>
  );
}

export function StatusBadge({ status, className = '' }: { status: string; className?: string }) {
  const icon =
    status === 'ADMIN_VERIFIED' ? <CheckCircle2 size={12} /> : status === 'AI_INFERRED' ? <Info size={12} /> : <AlertTriangle size={12} />;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none',
        SOURCE_STYLE[status] || SOURCE_STYLE.SELF_REPORTED,
        className,
      )}
    >
      {icon}
      {SOURCE_LABEL[status] || titleCase(status)}
    </span>
  );
}

export function ReadinessBadge({ indicator }: { indicator: string }) {
  if (indicator === 'READY') {
    return (
      <Badge tone="emerald">
        <CheckCircle2 size={12} /> Ready
      </Badge>
    );
  }
  if (indicator === 'DEVELOPING') {
    return (
      <Badge tone="amber">
        <AlertTriangle size={12} /> Developing
      </Badge>
    );
  }
  return (
    <Badge tone="rose">
      <XCircle size={12} /> Not ready yet
    </Badge>
  );
}

/* ---------------------------------- Forms ---------------------------------- */
export function Field({
  label,
  hint,
  error,
  required,
  children,
  className = '',
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <label className="label">
        {label}
        {required && <span className="ml-1 text-brand-300">*</span>}
      </label>
      {children}
      {error ? <p className="mt-1.5 text-xs text-rose-400">{error}</p> : hint ? <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{hint}</p> : null}
    </div>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const { className, ...rest } = props;
  return <input {...rest} className={cn('input', className)} />;
}

export function Textarea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { className, ...rest } = props;
  return <textarea {...rest} className={cn('input min-h-[110px] resize-y leading-relaxed', className)} />;
}

export function Select(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { className, children, ...rest } = props;
  return (
    <select {...rest} className={cn('input appearance-none bg-ink-900', className)}>
      {children}
    </select>
  );
}

/* ---------------------------------- Modal ---------------------------------- */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 py-8 sm:py-12">
          <motion.div
            className="fixed inset-0 bg-ink-950/80 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            className={cn('relative z-10 w-full rounded-2xl border border-white/10 bg-ink-850 shadow-2xl', widths[size])}
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/[0.07] px-5 py-4 sm:px-6">
              <div>
                <h2 className="text-lg font-bold text-white">{title}</h2>
                {description && <p className="mt-1 text-sm leading-relaxed text-slate-400">{description}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                aria-label="Close dialog"
              >
                <X size={18} />
              </button>
            </div>
            <div className="px-5 py-5 sm:px-6">{children}</div>
            {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-white/[0.07] px-5 py-4 sm:px-6">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  loading = false,
  tone = 'danger',
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  loading?: boolean;
  tone?: 'danger' | 'primary';
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-slate-300">{message}</p>
    </Modal>
  );
}

/* ----------------------------- States & loaders ----------------------------- */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  compact = false,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 text-center', compact ? 'py-8' : 'py-14')}>
      <span className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-brand-500/25 bg-brand-500/10 text-brand-300">
        <Icon size={22} />
      </span>
      <h3 className="text-base font-bold text-white">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={cn('skeleton', className)} />;
}

export function PageLoader({ label = 'Loading your workspace...' }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-slate-400">
      <Loader2 size={28} className="animate-spin text-brand-400" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function CardSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="card space-y-3 p-5">
      <Skeleton className="h-4 w-1/3" />
      {Array.from({ length: lines }).map((_, index) => (
        <Skeleton key={index} className={cn('h-3', index === lines - 1 ? 'w-2/3' : 'w-full')} />
      ))}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-500/25 bg-rose-500/[0.08] px-4 py-3.5">
      <div className="flex items-start gap-2.5 text-sm text-rose-200">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        <span className="leading-relaxed">{message}</span>
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" icon={<RefreshCw size={14} />} onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}

/* -------------------------------- Data display ------------------------------ */
export function StatCard({
  label,
  value,
  icon: Icon,
  hint,
  tone = 'violet',
  loading = false,
}: {
  label: string;
  value: string | number;
  icon: LucideIcon;
  hint?: string;
  tone?: 'violet' | 'emerald' | 'sky' | 'amber' | 'rose';
  loading?: boolean;
}) {
  const tones: Record<string, string> = {
    violet: 'border-brand-500/25 bg-brand-500/10 text-brand-300',
    emerald: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
    sky: 'border-sky-500/25 bg-sky-500/10 text-sky-300',
    amber: 'border-amber-500/25 bg-amber-500/10 text-amber-300',
    rose: 'border-rose-500/25 bg-rose-500/10 text-rose-300',
  };
  return (
    <Card className="p-5" hover>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
          {loading ? <Skeleton className="mt-3 h-8 w-20" /> : <p className="mt-2 text-3xl font-extrabold tracking-tight text-white">{value}</p>}
          {hint && <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{hint}</p>}
        </div>
        <span className={cn('inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border', tones[tone])}>
          <Icon size={19} />
        </span>
      </div>
    </Card>
  );
}

export function ProgressBar({
  value,
  max = 100,
  tone = 'violet',
  className = '',
  showLabel = false,
}: {
  value: number;
  max?: number;
  tone?: 'violet' | 'emerald' | 'sky' | 'amber' | 'rose';
  className?: string;
  showLabel?: boolean;
}) {
  const percent = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  const tones: Record<string, string> = {
    violet: 'from-brand-500 to-brand-300',
    emerald: 'from-emerald-500 to-emerald-300',
    sky: 'from-sky-500 to-sky-300',
    amber: 'from-amber-500 to-amber-300',
    rose: 'from-rose-500 to-rose-300',
  };
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.07]">
        <motion.div
          className={cn('h-full rounded-full bg-gradient-to-r', tones[tone])}
          initial={{ width: 0 }}
          animate={{ width: `${percent}%` }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
        />
      </div>
      {showLabel && <span className="w-10 text-right text-xs font-semibold text-slate-300">{Math.round(percent)}%</span>}
    </div>
  );
}

export function ScoreRing({
  score,
  size = 168,
  stroke = 12,
  label = 'Proof-of-Work',
  sublabel,
}: {
  score: number;
  size?: number;
  stroke?: number;
  label?: string;
  sublabel?: string;
}) {
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(100, score));
  const offset = circumference - (safe / 100) * circumference;
  const color = safe >= 75 ? '#34D399' : safe >= 45 ? '#A78BFA' : safe > 0 ? '#FBBF24' : '#64748B';
  return (
    <div className="relative inline-flex flex-col items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <defs>
          <linearGradient id={`score-ring-${size}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={color} />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#score-ring-${size})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-4xl font-extrabold tracking-tight text-white">{Number(score).toFixed(1)}</span>
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{label}</span>
        {sublabel && <span className="mt-0.5 text-[11px] text-slate-500">{sublabel}</span>}
      </div>
    </div>
  );
}

export function Avatar({ name, email = '', size = 'md' }: { name: string; email?: string; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: 'h-8 w-8 text-[11px]', md: 'h-10 w-10 text-xs', lg: 'h-14 w-14 text-base' };
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500/30 to-sky-500/20 font-bold text-brand-200 ring-1 ring-white/10',
        sizes[size],
      )}
    >
      {initials(name, email)}
    </span>
  );
}

export function InfoNote({ children, tone = 'violet' }: { children: ReactNode; tone?: 'violet' | 'amber' | 'sky' | 'emerald' }) {
  const tones = {
    violet: 'border-brand-500/20 bg-brand-500/[0.06] text-brand-100',
    amber: 'border-amber-500/25 bg-amber-500/[0.07] text-amber-100',
    sky: 'border-sky-500/25 bg-sky-500/[0.07] text-sky-100',
    emerald: 'border-emerald-500/25 bg-emerald-500/[0.07] text-emerald-100',
  };
  return (
    <div className={cn('flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs leading-relaxed', tones[tone])}>
      <Info size={15} className="mt-0.5 shrink-0 opacity-80" />
      <div>{children}</div>
    </div>
  );
}
