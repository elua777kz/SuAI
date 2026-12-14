/**
 * SuAI mark: a water drop (Kazakh "су" = water) containing three crop rows that double as
 * a level meter, and a single sensor node. Original artwork — see docs/design-system.md#logo.
 */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="7" fill="var(--color-bg-0)" stroke="var(--color-border)" />
      <path d="M16 4.5C16 4.5 7.5 13.6 7.5 19a8.5 8.5 0 0 0 17 0C24.5 13.6 16 4.5 16 4.5Z" fill="none" stroke="var(--color-data-water)" strokeWidth="2" />
      <path d="M11.5 18.5h9M12.5 22h7M14 25.3h4" stroke="var(--color-text-1)" strokeWidth="1.8" strokeLinecap="round" />
      <circle cx="16" cy="13.6" r="1.6" fill="var(--color-data-ok)" />
    </svg>
  );
}

export function Logo({ collapsed }: { collapsed?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={28} />
      {!collapsed && (
        <span className="text-[17px] font-semibold tracking-[-0.02em] text-text-1">
          Su<span className="text-text-3">AI</span>
        </span>
      )}
    </span>
  );
}
