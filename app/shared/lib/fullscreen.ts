/**
 * Ayudas para la API de pantalla completa del navegador. Reciben el documento
 * como argumento para poder probarlas sin un DOM real.
 */
export type FullscreenDocument = {
  documentElement: { requestFullscreen?: () => Promise<void> } | null;
  fullscreenElement: unknown;
  exitFullscreen?: () => Promise<void>;
};

export function supportsFullscreen(doc: FullscreenDocument | null | undefined): boolean {
  return Boolean(doc?.documentElement?.requestFullscreen);
}

export function isFullscreen(doc: FullscreenDocument | null | undefined): boolean {
  return Boolean(doc?.fullscreenElement);
}

export async function toggleFullscreen(doc: FullscreenDocument | null | undefined): Promise<void> {
  if (!doc) {
    return;
  }

  if (doc.fullscreenElement) {
    await doc.exitFullscreen?.();
    return;
  }

  const element = doc.documentElement;

  if (!element?.requestFullscreen) {
    return;
  }

  await element.requestFullscreen.call(element);
}
