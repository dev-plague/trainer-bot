import { useCallback, useEffect, useState } from "react";

import { isFullscreen, supportsFullscreen, toggleFullscreen } from "./fullscreen";

/**
 * Sigue el estado de pantalla completa del documento. En el servidor no hay
 * `document`, así que la primera renderización no muestra nada y el botón
 * aparece tras hidratar.
 */
export function useFullscreen() {
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") {
      return;
    }

    setSupported(supportsFullscreen(document));
    setActive(isFullscreen(document));

    const sync = () => setActive(isFullscreen(document));
    document.addEventListener("fullscreenchange", sync);

    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  const toggle = useCallback(async () => {
    if (typeof document === "undefined") {
      return;
    }

    try {
      await toggleFullscreen(document);
    } catch {
      // El navegador puede rechazar la petición (por ejemplo, sin gesto de
      // usuario o si otra app está en pantalla completa). Mantenemos el estado
      // que reporte el documento.
    }

    setActive(isFullscreen(document));
  }, []);

  return { supported, active, toggle };
}
