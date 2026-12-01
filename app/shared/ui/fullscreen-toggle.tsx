import { common } from "~/content/common";
import { useFullscreen } from "~/shared/lib/use-fullscreen";
import { cn } from "~/shared/lib/utils";
import { Button } from "./button";
import { ExitFullscreenIcon, FullscreenIcon } from "./icons";

type FullscreenToggleProps = {
  /** "icon" para cabeceras; "row" para listas de accesos como Ajustes. */
  layout?: "icon" | "row";
  className?: string;
};

export function FullscreenToggle({ layout = "icon", className }: FullscreenToggleProps) {
  const { supported, active, toggle } = useFullscreen();

  // Si el navegador no admite pantalla completa (por ejemplo, Safari en
  // iPhone), no mostramos un botón que no haría nada.
  if (!supported) {
    return null;
  }

  const label = active ? common.fullscreen.exit : common.fullscreen.enter;
  const hint = active ? common.fullscreen.exitHint : common.fullscreen.enterHint;
  const Icon = active ? ExitFullscreenIcon : FullscreenIcon;

  if (layout === "row") {
    return (
      <button
        type="button"
        onClick={toggle}
        aria-pressed={active}
        className={cn(
          "flex min-h-16 items-center gap-3 rounded-xl border bg-card p-4 text-left shadow-sm transition-colors hover:bg-muted",
          className,
        )}
      >
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
          <Icon size={20} />
        </span>
        <span className="flex-1 text-sm font-medium">{label}</span>
        <span className="text-right text-xs text-muted-foreground">{hint}</span>
      </button>
    );
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={className}
    >
      <Icon size={18} />
    </Button>
  );
}
