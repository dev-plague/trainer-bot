import { muscleLabel } from "~/content/exercises";
import { warningText } from "~/content/plans";
import type { MuscleGroup } from "~/features/exercises/domain/muscles";
import type { FocusedSessionWarning } from "~/features/plans";

export const freeSessionText = {
  entry: "Entrenar otra cosa hoy",
  entryHint: "Una sesión temporal para los músculos que elijas. No cambia tu plan.",
  title: "Entrenar otra cosa hoy",
  subtitle:
    "Elige de 1 a 3 músculos y cuánto tiempo tienes. No cambia tu plan ni tu próxima sesión.",
  back: "Volver al plan",
  musclesLabel: "¿Qué quieres entrenar?",
  musclesHelp: "Elige de 1 a 3 grupos. Con menos grupos podrás dedicarles más ejercicios.",
  maxMuscles: "Puedes elegir hasta 3 grupos.",
  timeLabel: "¿Cuánto tiempo tienes?",
  timeHelp:
    "Si pides más de lo razonable, te propongo una sesión más corta en vez de llenarla con series de más.",
  preview: "Ver la sesión",
  previewing: "Preparando…",
  previewTitle: "Tu sesión libre",
  warmup: "Calentamiento",
  main: "Trabajo principal",
  cooldown: "Enfriamiento",
  estimated: (minutes: number) => `Duración estimada: ${minutes} min`,
  requested: (minutes: number) => `Pediste ${minutes} min`,
  start: "Empezar sesión libre",
  starting: "Preparando…",
  changeSelection: "Cambiar selección",
  noMuscles: "Elige al menos un grupo.",
  tooMany: "Puedes elegir hasta 3 grupos.",
  noSession: "No pude armar la sesión con esa combinación. Prueba con otro grupo o más tiempo.",
  discardError: "No pude descartar la sesión. Inténtalo de nuevo.",
  warningsTitle: "Antes de empezar",
  discard: "Descartar",
  discardTitle: "¿Descartar la sesión libre?",
  discardBody: "No se guardará en tu historial. Tu plan no cambia.",
  discardConfirm: "Sí, descartar",
  discardCancel: "Cancelar",
  discarded: "Sesión libre descartada.",
  resumeTitle: "Tienes una sesión libre sin terminar",
  resumeBody: (focus: string) => `Enfocada en ${focus}. Puedes retomarla donde la dejaste.`,
  resume: "Retomar sesión libre",
  focus: (muscles: readonly MuscleGroup[]) => `Enfocada en ${muscleSentenceList(muscles)}`,
  warningTimeCapped: (muscles: readonly MuscleGroup[], minutes: number) =>
    `Para ${muscleSentenceList(muscles)}, unos ${minutes} minutos es suficiente; no hace falta más.`,
  warningUncovered: (muscle: string, minutes: number) =>
    `No cupo un ejercicio para ${muscle.toLocaleLowerCase("es")} con ${minutes} minutos. Prueba con más tiempo o menos grupos.`,
  warningRecent: (muscle: string, when: "today" | "yesterday") =>
    `Entrenaste ${muscle.toLocaleLowerCase("es")} ${when === "today" ? "hoy" : "ayer"}; si lo sientes cargado, considera otro grupo o una sesión ligera.`,
} as const;

/** Lista legible: «glúteo», «glúteo y core», «glúteo, core y espalda». */
export function muscleList(muscles: readonly MuscleGroup[]): string {
  const labels = muscles.map((muscle) => muscleLabel(muscle));

  if (labels.length <= 1) return labels[0] ?? "";
  if (labels.length === 2) return `${labels[0]} y ${labels[1]}`;

  return `${labels.slice(0, -1).join(", ")} y ${labels[labels.length - 1] ?? ""}`;
}

/** Igual que `muscleList`, pero para empezar o continuar una frase. */
export function muscleSentenceList(muscles: readonly MuscleGroup[]): string {
  const list = muscleList(muscles);

  return list.charAt(0).toLocaleLowerCase("es") + list.slice(1);
}

export function focusedWarningText(
  warning: FocusedSessionWarning,
  context: { muscles: readonly MuscleGroup[]; requestedMinutes: number },
): string {
  switch (warning.code) {
    case "time_capped":
      return freeSessionText.warningTimeCapped(context.muscles, Number(warning.detail));
    case "muscle_not_covered":
      return freeSessionText.warningUncovered(
        muscleLabel(warning.detail),
        context.requestedMinutes,
      );
    case "recently_trained":
      return freeSessionText.warningRecent(muscleLabel(warning.detail), warning.when);
    default:
      return warningText(warning);
  }
}
