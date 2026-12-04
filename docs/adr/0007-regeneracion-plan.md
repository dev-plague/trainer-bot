# ADR 0007 — Regeneración manual con snapshot de progresión

- **Estado:** aceptado
- **Fecha:** 2026-12-03
- **Decisión relacionada:** #108

## Contexto

El plan es un documento generado y no debe cambiar solo. Necesitamos dos entradas manuales al
mismo generador: renovar con una progresión basada en el feedback y ajustar cuando cambian
objetivo, días, equipo o limitaciones. Hay un solo plan activo por persona y el historial de
sesiones no se puede tocar.

## Decisión

1. **Renovar y Ajustar comparten el generador.** Renovar aplica una sola palanca de progresión
   (+1 serie, −1 RIR, variante más exigente o rango alto de repeticiones). Ajustar no aplica
   palanca: cambia las entradas y aplica solo las reglas de seguridad por molestia.
2. **La decisión es pura y determinista.** `features/plans/domain/progression.ts` recibe el
   feedback, el plan activo, el catálogo y el perfil; devuelve la palanca, la rotación A/B, las
   exclusiones y las regresiones. La misma entrada produce el mismo resultado.
3. **El feedback se resume antes de decidir.** Mayoría fácil → progresa; justo → rota A/B; muy
   duro → no progresa; sin feedback → rota A/B. El desempate es conservador. Una molestia
   repetida en el mismo ejercicio (≥ 2 sesiones) usa su regresión o lo excluye.
4. **El plan guarda la evidencia.** `plan` gana `source_plan_id`, `regeneration_kind` y
   `progression_snapshot` (jsonb). El snapshot incluye feedback, mayoría, palanca real,
   rotación, exclusiones, regresiones, avisos y `provisional: true`.
5. **Archivado transaccional.** Se reutiliza `saveGeneratedPlan`: archiva el activo y crea el
   nuevo con días y ejercicios en una transacción. Las sesiones y los planes viejos no se
   reescriben.
6. **`engine_version` sube a 5.** Los valores de progresión son provisionales y se documentan
   en `motor-de-planes.md` para revisión profesional.

## Alternativas consideradas

- **Progresión automática entre semanas.** El brief la excluye y quitaría control a la persona.
- **Tabla de semanas o de progresión.** Duplicaría estado que ya vive en el plan y en
  `workout_session`; el snapshot cubre la trazabilidad.
- **Regenerar en sitio (actualizar el plan activo).** Rompería los planes antiguos y el
  historial; archivar y crear es más simple y conserva la versión con la que se entrenó.
- **Aplicar varias palancas a la vez.** Hace imposible saber qué provocó un cambio y puede
  sobrecargar; se aplica una sola.

## Consecuencias

- La vista previa y el plan guardado usan la misma función pura; no hay una segunda ruta de
  generación.
- El feedback sin responder no bloquea la renovación: solo cambia a rotación A/B.
- Las molestias repetidas pueden dejar un día con menos ejercicios si no hay regresión
  compatible; se avisa con un typed warning.
- `engine_version` y el snapshot permiten auditar planes nuevos aunque cambien las reglas.

## Cuándo se revisa

- Tras la revisión profesional de los valores de progresión.
- Si se quiere permitir elegir la palanca manualmente.
- Si el historial necesita enlazar cada sesión con la versión del plan que la originó.
