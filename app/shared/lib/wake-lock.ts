import { useEffect, useSyncExternalStore } from "react";

/** Lo mínimo de la Screen Wake Lock API que necesita la app. */
export type WakeLockSentinelLike = {
  released: boolean;
  release: () => Promise<void>;
  addEventListener: (type: "release", listener: () => void) => void;
  removeEventListener: (type: "release", listener: () => void) => void;
};

export type WakeLockApiLike = {
  request: (type: "screen") => Promise<WakeLockSentinelLike>;
};

export type WakeLockNavigatorLike = {
  wakeLock?: WakeLockApiLike;
};

export type WakeLockDocumentLike = {
  visibilityState: string;
  addEventListener: (type: "visibilitychange", listener: () => void) => void;
  removeEventListener: (type: "visibilitychange", listener: () => void) => void;
};

export type WakeLockController = {
  start: () => Promise<void>;
  stop: () => Promise<void>;
  sync: () => Promise<void>;
  isHeld: () => boolean;
};

const STORAGE_KEY = "trainerbot:wake-lock";
const CHANGE_EVENT = "trainerbot:wake-lock-change";

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;

  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** La preferencia está activada por defecto, también sin almacenamiento. */
export function readWakeLockEnabled(storage: StorageLike | null = browserStorage()): boolean {
  if (!storage) return true;

  try {
    return storage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function writeWakeLockEnabled(
  enabled: boolean,
  storage: StorageLike | null = browserStorage(),
): void {
  try {
    storage?.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // Sin almacenamiento, la preferencia dura solo esta visita.
  }

  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }
}

export function supportsWakeLock(navigatorLike: unknown): navigatorLike is WakeLockNavigatorLike {
  if (!navigatorLike || typeof navigatorLike !== "object") return false;

  const wakeLock = (navigatorLike as { wakeLock?: unknown }).wakeLock;

  return Boolean(
    wakeLock &&
      typeof wakeLock === "object" &&
      typeof (wakeLock as WakeLockApiLike).request === "function",
  );
}

/**
 * Coordina una única solicitud de wake lock mientras la sesión está activa.
 * El navegador libera el bloqueo al ocultar la pestaña; este controlador lo
 * vuelve a pedir cuando la pestaña vuelve a ser visible.
 */
export function createWakeLockController(
  navigatorLike: WakeLockNavigatorLike | null | undefined,
  documentLike: WakeLockDocumentLike | null | undefined,
): WakeLockController {
  let sentinel: WakeLockSentinelLike | null = null;
  let started = false;
  let pending: Promise<void> | null = null;

  const clearSentinel = () => {
    sentinel = null;
  };

  const release = async (current: WakeLockSentinelLike) => {
    current.removeEventListener("release", clearSentinel);

    try {
      await current.release();
    } catch {
      // Si el navegador ya lo liberó, no hay nada que hacer.
    }
  };

  const acquire = async () => {
    if (!started || sentinel || !supportsWakeLock(navigatorLike)) return;
    if (pending) return pending;

    const api = navigatorLike.wakeLock;

    if (!api) return;

    pending = api
      .request("screen")
      .then(async (next) => {
        if (!started) {
          await release(next);
          return;
        }

        sentinel = next;
        next.addEventListener("release", clearSentinel);
      })
      .catch(() => {
        // Sin permiso, sin HTTPS o sin soporte real: la sesión sigue igual.
      })
      .finally(() => {
        pending = null;
      });

    return pending;
  };

  const sync = async () => {
    if (started && documentLike?.visibilityState === "visible") {
      await acquire();
    }
  };

  return {
    start: async () => {
      if (started) {
        await sync();
        return;
      }

      started = true;
      documentLike?.addEventListener("visibilitychange", sync);
      await sync();
    },
    stop: async () => {
      if (!started) return;

      started = false;
      documentLike?.removeEventListener("visibilitychange", sync);

      const current = sentinel;

      sentinel = null;

      if (current) {
        await release(current);
      }
    },
    sync,
    isHeld: () => sentinel !== null,
  };
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};

  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useWakeLockEnabled(): boolean {
  return useSyncExternalStore(subscribe, readWakeLockEnabled, () => true);
}

export function setWakeLockEnabled(enabled: boolean): void {
  writeWakeLockEnabled(enabled);
}

/**
 * Pide el bloqueo mientras `active` y la preferencia estén activos. Al
 * desmontar (salir, terminar o descartar) libera el bloqueo.
 */
export function useWakeLock(active: boolean): void {
  const enabled = useWakeLockEnabled();

  useEffect(() => {
    if (!active || !enabled || typeof navigator === "undefined") return;

    const controller = createWakeLockController(
      navigator as WakeLockNavigatorLike,
      typeof document === "undefined" ? null : document,
    );

    void controller.start();

    return () => {
      void controller.stop();
    };
  }, [active, enabled]);
}
