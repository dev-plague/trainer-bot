import { common } from "~/content/common";
import { cn } from "~/shared/lib/utils";
import { setWakeLockEnabled, useWakeLockEnabled } from "~/shared/lib/wake-lock";
import { WakeLockIcon } from "./icons";

export function WakeLockToggle({ className }: { className?: string }) {
  const enabled = useWakeLockEnabled();

  const toggle = () => {
    setWakeLockEnabled(!enabled);
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={common.wakeLock.title}
      onClick={toggle}
      className={cn(
        "flex min-h-16 items-center gap-3 rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted",
        className,
      )}
    >
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
        <WakeLockIcon size={20} />
      </span>
      <span className="flex-1">
        <span className="block text-sm font-medium">{common.wakeLock.title}</span>
        <span className="block text-xs leading-relaxed text-muted-foreground">
          {common.wakeLock.description}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors",
          enabled ? "bg-primary" : "bg-muted",
        )}
      >
        <span
          className={cn(
            "size-5 rounded-full border border-border/50 shadow-sm transition-transform",
            enabled ? "translate-x-5 bg-primary-foreground" : "translate-x-0 bg-card",
          )}
        />
      </span>
    </button>
  );
}
