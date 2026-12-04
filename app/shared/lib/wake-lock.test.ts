import { describe, expect, it, vi } from "vitest";

import {
  createWakeLockController,
  readWakeLockEnabled,
  supportsWakeLock,
  writeWakeLockEnabled,
} from "./wake-lock";

type Listener = () => void;

function fakeSentinel() {
  const listeners = new Set<Listener>();

  return {
    released: false,
    release: vi.fn().mockResolvedValue(undefined),
    addEventListener: vi.fn((_type: "release", listener: Listener) => listeners.add(listener)),
    removeEventListener: vi.fn((_type: "release", listener: Listener) =>
      listeners.delete(listener),
    ),
    emitRelease: () => {
      for (const listener of listeners) listener();
    },
  };
}

function fakeDocument(visibilityState = "visible") {
  const listeners = new Set<Listener>();
  const documentLike = {
    visibilityState,
    addEventListener: vi.fn((_type: "visibilitychange", listener: Listener) => {
      listeners.add(listener);
    }),
    removeEventListener: vi.fn((_type: "visibilitychange", listener: Listener) => {
      listeners.delete(listener);
    }),
    setVisibility: (next: string) => {
      documentLike.visibilityState = next;

      for (const listener of listeners) listener();
    },
  };

  return documentLike;
}

function fakeNavigator() {
  const sentinel = fakeSentinel();
  const request = vi.fn().mockResolvedValue(sentinel);

  return { navigator: { wakeLock: { request } }, request, sentinel };
}

describe("supportsWakeLock", () => {
  it("detecta la API y rechaza navegadores sin ella", () => {
    expect(supportsWakeLock(fakeNavigator().navigator)).toBe(true);
    expect(supportsWakeLock({})).toBe(false);
    expect(supportsWakeLock(null)).toBe(false);
    expect(supportsWakeLock(undefined)).toBe(false);
  });
});

describe("createWakeLockController", () => {
  it("pide el bloqueo al iniciar y lo libera al parar", async () => {
    const { navigator, request, sentinel } = fakeNavigator();
    const controller = createWakeLockController(navigator, fakeDocument());

    await controller.start();

    expect(request).toHaveBeenCalledWith("screen");
    expect(controller.isHeld()).toBe(true);

    await controller.stop();

    expect(sentinel.release).toHaveBeenCalledOnce();
    expect(controller.isHeld()).toBe(false);
  });

  it("vuelve a pedirlo al recuperar visibilidad después de que el navegador lo libere", async () => {
    const { navigator, request, sentinel } = fakeNavigator();
    const documentLike = fakeDocument();
    const controller = createWakeLockController(navigator, documentLike);

    await controller.start();
    expect(request).toHaveBeenCalledTimes(1);

    // El navegador libera el bloqueo al ocultar la pestaña.
    sentinel.emitRelease();
    documentLike.setVisibility("hidden");

    expect(controller.isHeld()).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);

    documentLike.setVisibility("visible");

    await Promise.resolve();

    expect(request).toHaveBeenCalledTimes(2);
    expect(controller.isHeld()).toBe(true);
  });

  it("no pide nada si la pestaña ya está oculta", async () => {
    const { navigator, request } = fakeNavigator();
    const controller = createWakeLockController(navigator, fakeDocument("hidden"));

    await controller.start();

    expect(request).not.toHaveBeenCalled();
  });

  it("no falla si la API no existe o la solicitud se rechaza", async () => {
    const withoutApi = createWakeLockController({}, fakeDocument());

    await expect(withoutApi.start()).resolves.toBeUndefined();
    await expect(withoutApi.stop()).resolves.toBeUndefined();

    const rejected = createWakeLockController(
      { wakeLock: { request: vi.fn().mockRejectedValue(new Error("sin permiso")) } },
      fakeDocument(),
    );

    await expect(rejected.start()).resolves.toBeUndefined();
    expect(rejected.isHeld()).toBe(false);
  });

  it("libera el bloqueo si se detiene mientras la solicitud está en vuelo", async () => {
    const sentinel = fakeSentinel();
    let resolveRequest: (value: typeof sentinel) => void = () => {};
    const request = vi.fn(
      () =>
        new Promise<typeof sentinel>((resolve) => {
          resolveRequest = resolve;
        }),
    );
    const controller = createWakeLockController({ wakeLock: { request } }, fakeDocument());

    const starting = controller.start();

    await controller.stop();
    resolveRequest(sentinel);
    await starting;

    expect(sentinel.release).toHaveBeenCalledOnce();
    expect(controller.isHeld()).toBe(false);
  });
});

describe("preferencia de pantalla encendida", () => {
  it("está activada por defecto y se puede desactivar", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };

    expect(readWakeLockEnabled(storage)).toBe(true);

    writeWakeLockEnabled(false, storage);

    expect(readWakeLockEnabled(storage)).toBe(false);
    expect(values.get("trainerbot:wake-lock")).toBe("off");
  });

  it("sin almacenamiento la preferencia sigue activada", () => {
    expect(readWakeLockEnabled(null)).toBe(true);
    expect(() => writeWakeLockEnabled(false, null)).not.toThrow();
  });
});
