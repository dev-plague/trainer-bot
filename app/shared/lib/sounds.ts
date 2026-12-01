import { useEffect, useSyncExternalStore } from "react";

export type SoundName = "rest-end" | "session-end" | "hold-end";

type Note = {
  frequency: number;
  /** Segundos desde el inicio del sonido. */
  offset: number;
  duration: number;
  gain: number;
};

/**
 * Señales cortas y distintas entre sí. El descanso avanza, la sesión cierra con
 * un arpegio algo más cálido y la cuenta isométrica usa una sola nota.
 */
const NOTES: Record<SoundName, Note[]> = {
  "rest-end": [
    { frequency: 659.25, offset: 0, duration: 0.45, gain: 0.09 },
    { frequency: 880, offset: 0.18, duration: 0.65, gain: 0.08 },
  ],
  "session-end": [
    { frequency: 523.25, offset: 0, duration: 0.5, gain: 0.09 },
    { frequency: 659.25, offset: 0.16, duration: 0.5, gain: 0.09 },
    { frequency: 783.99, offset: 0.32, duration: 0.85, gain: 0.08 },
  ],
  "hold-end": [{ frequency: 880, offset: 0, duration: 0.5, gain: 0.08 }],
};

const STORAGE_KEY = "trainerbot:sounds";
const CHANGE_EVENT = "trainerbot:sounds-change";

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined" || !window.AudioContext) {
    return null;
  }

  if (!audioContext) {
    try {
      audioContext = new window.AudioContext();
    } catch {
      audioContext = null;
    }
  }

  return audioContext;
}

/** Desbloquea el audio dentro de un gesto del usuario (política de autoplay). */
export function primeSound(): void {
  if (!soundEnabled()) {
    return;
  }

  const context = getAudioContext();

  if (context?.state === "suspended") {
    void context.resume().catch(() => {});
  }
}

export function soundEnabled(): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // Sin almacenamiento, la preferencia dura solo esta visita.
  }

  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function playTone(context: AudioContext, note: Note, start: number): void {
  const noteStart = start + note.offset;

  for (const [harmonic, level] of [
    [1, 1],
    [2, 0.18],
  ] as const) {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();

    oscillator.type = "sine";
    oscillator.frequency.value = note.frequency * harmonic;

    envelope.gain.setValueAtTime(0, noteStart);
    envelope.gain.linearRampToValueAtTime(note.gain * level, noteStart + 0.02);
    envelope.gain.exponentialRampToValueAtTime(0.0001, noteStart + note.duration);

    oscillator.connect(envelope);
    envelope.connect(context.destination);

    oscillator.start(noteStart);
    oscillator.stop(noteStart + note.duration + 0.05);
  }
}

export function playSound(name: SoundName): void {
  if (!soundEnabled()) {
    return;
  }

  const context = getAudioContext();

  if (!context) {
    return;
  }

  if (context.state === "suspended") {
    void context.resume().catch(() => {});
  }

  const start = context.currentTime + 0.02;

  for (const note of NOTES[name]) {
    playTone(context, note, start);
  }
}

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);

  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useSoundEnabled(): boolean {
  return useSyncExternalStore(subscribe, soundEnabled, () => true);
}

/**
 * Algunos navegadores crean el contexto de audio suspendido hasta que hay un
 * gesto. Lo desbloqueamos en la primera interacción de la sesión.
 */
export function useSoundPrimer(): void {
  useEffect(() => {
    const unlock = () => primeSound();

    window.addEventListener("pointerdown", unlock, { once: true, passive: true });
    window.addEventListener("keydown", unlock, { once: true });

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);
}
