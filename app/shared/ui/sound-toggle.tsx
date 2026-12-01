import { common } from "~/content/common";
import { playSound, setSoundEnabled, useSoundEnabled } from "~/shared/lib/sounds";
import { cn } from "~/shared/lib/utils";
import { SoundOffIcon, SoundOnIcon } from "./icons";

export function SoundToggle({ className }: { className?: string }) {
  const enabled = useSoundEnabled();
  const Icon = enabled ? SoundOnIcon : SoundOffIcon;

  const toggle = () => {
    const next = !enabled;

    setSoundEnabled(next);

    // Probar el aviso al activarlo sirve de confirmación sin tener que esperar
    // a que termine un descanso.
    if (next) {
      playSound("rest-end");
    }
  };

  return (
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      aria-label={common.sounds.title}
      onClick={toggle}
      className={cn(
        "flex min-h-16 items-center gap-3 rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted",
        className,
      )}
    >
      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
        <Icon size={20} />
      </span>
      <span className="flex-1">
        <span className="block text-sm font-medium">{common.sounds.title}</span>
        <span className="block text-xs leading-relaxed text-muted-foreground">
          {common.sounds.description}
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
