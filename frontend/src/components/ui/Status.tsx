import { AlertOctagon, AlertTriangle, CheckCircle2, CircleDashed, CircleOff, Droplets, Eye, type LucideIcon } from "lucide-react";
import { useT } from "../../lib/i18n";
import { cx } from "../../lib/cx";
import { BG, TEXT, statusTone, type Tone } from "../../lib/tone";

/* Status is always shape + text + colour — never colour alone. */
const ICON: Record<Tone, LucideIcon> = {
  ok: CheckCircle2,
  warn: AlertTriangle,
  crit: AlertOctagon,
  water: Droplets,
  off: CircleOff,
  ai: Eye,
  rain: Droplets,
  neutral: CircleDashed,
};

export function StatusLabel({ status, label, className, compact }: { status: string; label?: string; className?: string; compact?: boolean }) {
  const { t } = useT();
  const tone = statusTone(status);
  const Icon = ICON[tone];
  const text = label ?? t(`status.${status}`);
  return (
    <span className={cx("inline-flex min-w-0 items-center gap-1.5 text-xs", TEXT[tone], className)}>
      <Icon size={13} strokeWidth={1.75} aria-hidden className="shrink-0" />
      {compact ? <span className="sr-only">{text}</span> : <span className="truncate">{text}</span>}
    </span>
  );
}

export function ActionLabel({ action }: { action: string }) {
  const { t } = useT();
  const tone = statusTone(action);
  const Icon = ICON[tone];
  return (
    <span className={cx("inline-flex items-center gap-1.5 rounded-sm border px-1.5 py-0.5 text-xs font-medium", TEXT[tone])} style={{ borderColor: "color-mix(in srgb, currentColor 35%, transparent)" }}>
      <Icon size={12} strokeWidth={2} aria-hidden />
      {t(`action.${action}`)}
    </span>
  );
}

export function Dot({ tone, className }: { tone: Tone; className?: string }) {
  return <span aria-hidden className={cx("inline-block size-1.5 shrink-0 rounded-full", BG[tone], className)} />;
}
