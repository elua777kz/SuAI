import { AlertTriangle, Inbox, RotateCw } from "lucide-react";
import type { ReactNode } from "react";
import { useT } from "../../lib/i18n";
import { cx } from "../../lib/cx";

export function LoadingSkeleton({ rows = 3, className, height }: { rows?: number; className?: string; height?: number }) {
  const { t } = useT();
  return (
    <div role="status" aria-live="polite" className={cx("flex flex-1 flex-col gap-2", className)} style={height ? { minHeight: height } : undefined}>
      <span className="sr-only">{t("common.loading")}</span>
      <div className="skeleton h-7 w-1/3 rounded-sm" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="skeleton h-3 rounded-sm" style={{ width: `${90 - i * 12}%` }} />
      ))}
      {height && <div className="skeleton mt-1 flex-1 rounded-sm" />}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  const { t } = useT();
  return (
    <div role="alert" className="flex flex-1 flex-col items-start justify-center gap-2 py-4 text-sm">
      <div className="flex items-center gap-2 text-data-crit">
        <AlertTriangle size={15} strokeWidth={1.75} aria-hidden />
        {t("common.error")}
      </div>
      {error instanceof Error && <code className="num text-xs text-text-3">{error.message}</code>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="inline-flex items-center gap-1.5 rounded-sm border border-border px-2 py-1 text-xs text-text-2 hover:border-border-strong hover:text-text-1">
          <RotateCw size={12} aria-hidden /> {t("common.retry")}
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, hint, children }: { title?: string; hint?: string; children?: ReactNode }) {
  const { t } = useT();
  return (
    <div className="flex flex-1 flex-col items-start justify-center gap-1 py-4 text-sm text-text-3">
      <div className="flex items-center gap-2 text-text-2">
        <Inbox size={15} strokeWidth={1.5} aria-hidden /> {title ?? t("common.noData")}
      </div>
      <p className="text-xs">{hint ?? t("common.noDataHint")}</p>
      {children}
    </div>
  );
}

/** Render loading / error / empty / content for a react-query result. */
export function Async<T>({
  q,
  children,
  empty,
  skeleton,
}: {
  q: { data?: T; isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown; isPlaceholderData?: boolean };
  children: (data: T) => ReactNode;
  empty?: (data: T) => boolean;
  skeleton?: ReactNode;
}) {
  if (q.isLoading && q.data === undefined) return <>{skeleton ?? <LoadingSkeleton />}</>;
  if (q.isError && q.data === undefined) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  if (q.data === undefined) return <LoadingSkeleton />;
  if (empty?.(q.data)) return <EmptyState />;
  return <div className={cx("flex min-h-0 flex-1 flex-col transition-opacity duration-[var(--duration-base)]", q.isPlaceholderData && "opacity-60")}>{children(q.data)}</div>;
}
