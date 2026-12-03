export const progressText = {
  title: "Tu progreso",
  subtitle: "Sin rachas ni comparaciones. Solo lo que has hecho y lo que tenías planificado.",
  totalLabel: "Sesiones completadas",
  totalDetail: (plan: number, free: number) =>
    `${plan} del plan · ${free} ${free === 1 ? "libre" : "libres"}`,
  thisWeekTitle: "Esta semana",
  thisWeek: (done: number, planned: number) => `Llevas ${done} de ${planned}.`,
  thisWeekNoPlan: "Todavía no hay un plan para esta semana.",
  thisWeekFree: (count: number) =>
    `${count} ${count === 1 ? "sesión libre" : "sesiones libres"} aparte.`,
  weeksTitle: "Últimas 8 semanas",
  howTitle: "Cómo leerlo",
  weekLabel: (label: string) => `Semana del ${label}`,
  planDone: (done: number, planned: number) => `${done} de ${planned}`,
  noPlan: "Sin plan",
  freeCount: (count: number) => `${count} ${count === 1 ? "libre" : "libres"}`,
  emptyTitle: "Todavía no hay sesiones completadas",
  emptyBody:
    "Cuando termines la primera, aquí verás tu semana sin juicios ni comparaciones. Lo importante es volver.",
  emptyAction: "Ir a mi plan",
  barLabel: (done: number, planned: number, week: string) =>
    `${week}: ${done} de ${planned} sesiones del plan completadas.`,
  honestNote:
    "Las sesiones descartadas no cuentan. Las libres se muestran aparte porque no forman parte del plan.",
};
