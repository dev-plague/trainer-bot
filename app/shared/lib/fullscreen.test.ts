import { describe, expect, it, vi } from "vitest";

import {
  type FullscreenDocument,
  isFullscreen,
  supportsFullscreen,
  toggleFullscreen,
} from "./fullscreen";

function fakeDocument(overrides: Partial<FullscreenDocument> = {}): FullscreenDocument {
  return {
    documentElement: { requestFullscreen: vi.fn().mockResolvedValue(undefined) },
    fullscreenElement: null,
    exitFullscreen: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe("supportsFullscreen", () => {
  it("acepta un documento con requestFullscreen", () => {
    expect(supportsFullscreen(fakeDocument())).toBe(true);
  });

  it("rechaza navegadores sin la API o sin documento", () => {
    expect(supportsFullscreen(fakeDocument({ documentElement: {} }))).toBe(false);
    expect(supportsFullscreen(fakeDocument({ documentElement: null }))).toBe(false);
    expect(supportsFullscreen(null)).toBe(false);
    expect(supportsFullscreen(undefined)).toBe(false);
  });
});

describe("isFullscreen", () => {
  it("detecta si hay un elemento en pantalla completa", () => {
    expect(isFullscreen(fakeDocument())).toBe(false);
    expect(isFullscreen(fakeDocument({ fullscreenElement: {} }))).toBe(true);
    expect(isFullscreen(null)).toBe(false);
  });
});

describe("toggleFullscreen", () => {
  it("entra en pantalla completa cuando no lo está", async () => {
    const doc = fakeDocument();

    await toggleFullscreen(doc);

    expect(doc.documentElement?.requestFullscreen).toHaveBeenCalledOnce();
    expect(doc.exitFullscreen).not.toHaveBeenCalled();
  });

  it("sale de pantalla completa cuando ya lo está", async () => {
    const doc = fakeDocument({ fullscreenElement: {} });

    await toggleFullscreen(doc);

    expect(doc.exitFullscreen).toHaveBeenCalledOnce();
    expect(doc.documentElement?.requestFullscreen).not.toHaveBeenCalled();
  });

  it("no falla si el navegador no permite pantalla completa", async () => {
    const doc = fakeDocument({ documentElement: {} });

    await expect(toggleFullscreen(doc)).resolves.toBeUndefined();
  });
});
