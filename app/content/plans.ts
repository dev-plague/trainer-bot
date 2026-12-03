import type { EquivalenceGroup } from "~/features/exercises";
import {
  type DaySwapRejection,
  type PlanDayCategory,
  type PlanExercisePrescription,
  type PlanWarning,
  type SharedDayPrescription,
  samePrescription,
} from "~/features/plans";

export const plansText = {
  formTitle: "Armemos tu plan",
  formSubtitle: "Con esto elijo ejercicios y volumen. Puedes volver a generarlo cuando quieras.",
  fields: {
    goal: "Objetivo",
    level: "Nivel",
    days: "Días por semana",
    minutes: "Minutos por sesión",
    place: "Dónde entrenas",
    equipment: "Equipo disponible",
    mode: "Modo",
    limitations: "Lesiones o limitaciones",
  },
  goals: {
    general_health: "Salud general",
    fat_loss: "Perder grasa",
    strength: "Fuerza y músculo",
    endurance: "Resistencia",
  },
  goalNotes: {
    fat_loss:
      "Perder grasa depende sobre todo de la alimentación, que está fuera de mi alcance. No prometo reducción localizada.",
  },
  levels: {
    beginner: "Principiante",
    intermediate: "Intermedio",
    advanced: "Avanzado",
  },
  places: {
    home: "En casa",
    gym: "Gimnasio",
    outdoor: "Al aire libre",
  },
  modes: {
    strict: "Estricto: el plan queda fijo",
    flexible: "Flexible: puedo cambiar ejercicios equivalentes",
  },
  modesShort: {
    strict: "Estricto",
    flexible: "Flexible",
  },
  equipmentHelp: "Marca solo lo que tengas. El peso corporal no hay que marcarlo.",
  limitationsLabel: "Lesiones o limitaciones (opcional)",
  limitationsPlaceholder: "Ej.: molestia en la rodilla derecha, dolor de hombro…",
  limitationsHelp:
    "Lo uso para excluir ejercicios contraindicados. No sustituye una valoración médica.",
  submit: "Generar plan",
  generating: "Generando plan…",
  formError: "Revisa los campos marcados.",
  planTitle: "Tu plan",
  planSubtitle: "Este es el plan que voy a seguir contigo.",
  meta: {
    goal: "Objetivo",
    mode: "Modo",
    days: "Días",
    minutes: "Minutos",
  },
  dayLabel: "Día",
  regenerate: "Crear un plan nuevo",
  change: "Cambiar",
  regeneration: {
    adjustAction: "Ajustar mi plan",
    renewAction: "Renovar plan",
    renewSuggested: "Ya toca revisarlo",
    renewWait: (days: number) => `Podrás renovar en ${days} ${days === 1 ? "día" : "días"}.`,
    renewTitle: "Renovar plan",
    renewSubtitle:
      "Reviso cómo te fue en las sesiones del plan y cambio una sola cosa para las próximas semanas.",
    adjustTitle: "Ajustar mi plan",
    adjustSubtitle:
      "Cambia objetivo, días, minutos, lugar, equipo o limitaciones. Genero un plan nuevo y conservo tu historial.",
    feedbackSummary: (answered: number) =>
      answered === 0
        ? "Todavía no hay feedback de sesiones del plan."
        : `Feedback de ${answered} ${answered === 1 ? "sesión" : "sesiones"}.`,
    majority: {
      easy: "La mayoría fueron fáciles.",
      just_right: "La mayoría fueron justas.",
      too_hard: "La mayoría fueron muy duras.",
      none: "Sin respuestas de dureza.",
    },
    lever: {
      sets: "+1 serie",
      rir: "−1 RIR",
      variant: "una variante más exigente",
      reps: "la parte alta del rango de repeticiones",
      none: "sin subir el volumen",
    },
    rotation: "Roto las variantes A/B sin subir volumen.",
    excluded: (name: string) => `Quito ${name} por molestia repetida.`,
    regressed: (from: string, to: string) => `Cambio ${from} por ${to} por molestia repetida.`,
    noChanges: "El plan candidato es igual al anterior.",
    previewTitle: "Así cambiaría tu plan",
    previewBody:
      "Revisa los cambios antes de confirmar. El plan anterior se archiva y tu historial no se toca.",
    confirm: "Crear plan nuevo",
    confirming: "Creando plan…",
    cancel: "Cancelar",
    limitationsNotice:
      "El filtro de contraindicaciones es aproximado, no clínico. Si hay una lesión, consulta a un especialista antes de entrenar.",
    saved: "Plan renovado. El anterior queda archivado.",
    error: "No pude generar el plan. Inténtalo de nuevo.",
    dayChanges: (day: number) => `Día ${day}`,
    changeAdded: (name: string) => `Entra ${name}.`,
    changeRemoved: (name: string) => `Sale ${name}.`,
    changeChanged: (name: string, from: string, to: string) => `${name}: de ${from} a ${to}.`,
  },
  swap: {
    action: "Cambiar de día",
    title: "Cambiar de día",
    subtitle:
      "Elige otro día pendiente. Solo cambia el orden: lo que hay dentro de cada día sigue igual.",
    optionsLabel: "Otros días pendientes",
    noOptions: "No hay otro día pendiente para intercambiar.",
    currentLabel: "Este día",
    targetLabel: "Lo cambias por",
    confirmTitle: "Confirma el intercambio",
    confirm: "Sí, intercambiar",
    chooseAnother: "Elegir otro",
    swapping: "Intercambiando…",
    undo: "Deshacer",
    undone: "Volviste al orden anterior.",
    undoError: "No pude deshacer el cambio. Inténtalo de nuevo.",
    error: "No pude cambiar los días. Inténtalo de nuevo.",
    warning: (firstDay: number, secondDay: number) =>
      `Después del cambio, los días ${firstDay} y ${secondDay} trabajan los mismos músculos seguidos; si te sientes cargado, puedes volver a cambiarlos.`,
    errors: {
      invalid_request: "No pude leer el cambio. Inténtalo de nuevo.",
      strict_mode: "En modo estricto el plan es fijo, así que no puedo cambiar días.",
      same_day: "Elige un día distinto.",
      unknown_day: "Ese día ya no forma parte del plan.",
      completed_day: "No puedo mover un día que ya completaste.",
    } satisfies Record<DaySwapRejection | "invalid_request", string>,
  },
  substituteTitle: "Cambiar ejercicio",
  substituteSubtitle:
    "Solo aparecen ejercicios del mismo tipo que puedas hacer con tu equipo y sin chocar con tus limitaciones.",
  currentLabel: "Ahora",
  optionsLabel: "Opciones",
  noOptions: "No hay otra opción compatible con tu equipo y tus limitaciones.",
  apply: "Usar este",
  cancel: "Cancelar",
  changing: "Cambiando…",
  changeConfirmed: (name: string) => `Listo: ahora haces «${name}».`,
  changeError: "No pude cambiar el ejercicio. Inténtalo otra vez.",
  emptyDay: "Este día quedó sin ejercicios.",
  types: {
    strength: "Fuerza",
    isometric: "Isométrico",
    cardio: "Cardio",
    mobility: "Movilidad",
  },
  categories: {
    full_body: "Cuerpo completo",
    upper: "Torso",
    lower: "Pierna",
    push_quads: "Empuje y cuádriceps",
    pull_posterior: "Tirón y cadena posterior",
    legs_shoulders_core: "Piernas, hombros y core",
    cardio: "Cardio",
  },
  intensities: {
    light: "ligero",
    moderate: "moderado",
    light_moderate: "ligero-moderado",
  },
  groups: {
    squat: "sentadilla",
    lunge: "zancada",
    push: "empuje",
    pull: "tirón",
    hinge: "bisagra de cadera",
    core: "core",
    cardio: "cardio",
    calves: "gemelos",
    mobility: "movilidad",
  } satisfies Record<EquivalenceGroup, string>,
  warningsTitle: "Ajustes que hice",
  nextSession: "Tu próxima sesión",
  continueSession: "Continúa donde quedaste",
  startDay: "Empezar este día",
  exercisesCount: (count: number) => `${count} ejercicios`,
  mobilitySummary: (warmup: number, cooldown: number) =>
    `Calentamiento ${warmup} min · Enfriamiento ${cooldown} min`,
  completed: "Completado",
  completedDay: "Completaste este día",
  sharedDayLabel: "Base del día",
  weekCompleteTitle: "Semana cumplida",
  weekCompleteBody:
    "Completaste todos los días de este plan. Descansa y vuelve cuando quieras empezar otra semana.",
  rir: {
    trigger: "¿Qué significa?",
    title: "Repeticiones en reserva (RIR)",
    body: "El RIR es cuántas repeticiones más podrías hacer cuando terminas la serie. Nos sirve para entrenar cerca del esfuerzo, sin llegar al fallo.",
    example:
      "Si te digo «deja unas 4 repeticiones sin hacer», termina la serie cuando sientas que aún podrías hacer 4 más.",
  },
  timedOption: "Por tiempo",
  optionEquipment: "Equipo",
};

export function rirText(rir: number): string {
  const reserve = Math.max(1, Math.round(rir));

  if (reserve === 1) return "Deja 1 repetición sin hacer";

  return `Deja unas ${reserve} repeticiones sin hacer`;
}

export function prescriptionText(prescription: PlanExercisePrescription["prescription"]): string {
  switch (prescription.kind) {
    case "strength": {
      // Compatibilidad con planes guardados antes de las repeticiones por rango.
      const reps = prescription.reps as { min: number; max: number } | number;
      const label =
        typeof reps === "number"
          ? String(reps)
          : reps.min === reps.max
            ? String(reps.min)
            : `${reps.min}-${reps.max}`;

      return `${prescription.sets} × ${label} reps · ${rirText(prescription.rir)} · ${prescription.restSeconds} s de descanso`;
    }
    case "isometric":
      return `${prescription.sets} × ${prescription.seconds.min}-${prescription.seconds.max} s · ${prescription.restSeconds} s de descanso`;
    case "cardio":
      return `${prescription.minutes} min · ${plansText.intensities[prescription.intensity]}`;
    case "mobility": {
      const seconds =
        prescription.seconds.min === prescription.seconds.max
          ? String(prescription.seconds.min)
          : `${prescription.seconds.min}-${prescription.seconds.max}`;

      return `${prescription.sets} × ${seconds} s · ${prescription.restSeconds} s de descanso`;
    }
  }
}

/**
 * Lo que va en cada tarjeta cuando la cabecera ya muestra la prescripción
 * común del día: si el ejercicio repite lo mismo, la tarjeta no lo repite.
 */
export function prescriptionDetailText(
  prescription: PlanExercisePrescription["prescription"],
  shared: SharedDayPrescription | null,
): string | null {
  if (shared && samePrescription(prescription, shared)) return null;

  return prescriptionText(prescription);
}

export function warningText(warning: PlanWarning): string {
  switch (warning.code) {
    case "missing_pattern": {
      const group = warning.detail
        ? (plansText.groups[warning.detail as EquivalenceGroup] ?? warning.detail)
        : "ese patrón";

      return `No encontré ejercicios de ${group} para tu equipo; ese patrón quedó fuera.`;
    }
    case "missing_mobility":
      return warning.detail === "warmup"
        ? "No encontré movilidad de calentamiento compatible con tus limitaciones. Puedes calentar caminando unos minutos."
        : "No encontré movilidad de enfriamiento compatible con tus limitaciones. Puedes terminar con respiraciones lentas.";
    case "session_too_short":
      return `El día ${warning.detail ?? ""} quedó corto: menos de 10 minutos de trabajo.`;
    case "equipment_limited":
      return "Tu equipo limitó algunas opciones; ajusté el plan a lo que tienes.";
    case "discomfort_regression":
      return `La molestia en ${warning.detail ?? "un ejercicio"} se repitió; lo cambié por una versión más fácil.`;
    case "discomfort_excluded":
      return `Quité ${warning.detail ?? "un ejercicio"} porque la molestia se repitió. Si es dolor, consulta a un especialista.`;
    case "progression_applied":
      return `Subí un poco la exigencia: ${
        plansText.regeneration.lever[
          (warning.detail as keyof typeof plansText.regeneration.lever) ?? "none"
        ]
      }.`;
    case "no_progression":
      return warning.detail === "too_hard"
        ? "No subí la exigencia: la mayoría de las sesiones fueron muy duras."
        : "No subí la exigencia: ya estás en el tope de tu perfil.";
  }
}

/** Nombre de un día en el intercambio, con su categoría. */
export function swapDayName(dayIndex: number, category: PlanDayCategory): string {
  return `Día ${dayIndex + 1} · ${plansText.categories[category]}`;
}

/** Texto de la confirmación antes de intercambiar dos días. */
export function swapConfirmText(fromDay: number, toDay: number): string {
  return `El día ${fromDay} pasará al lugar del día ${toDay} y el día ${toDay} al del día ${fromDay}. El contenido de cada día no cambia.`;
}

/** Resumen del cambio para el aviso emergente. */
export function swapSuccessText(fromDay: number, toDay: number): string {
  return `Cambiaste el día ${fromDay} con el día ${toDay}.`;
}

/** Anuncio accesible con la próxima sesión ya recalculada. */
export function swapAnnouncementText(
  fromDay: number,
  toDay: number,
  nextDay: number | null,
): string {
  const change = swapSuccessText(fromDay, toDay);

  return nextDay === null
    ? `${change} Ya no queda ningún día pendiente.`
    : `${change} Tu próxima sesión es el día ${nextDay}.`;
}
