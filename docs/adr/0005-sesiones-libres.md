# ADR 0005 — Sesiones libres sobre la misma tabla de sesiones

- **Estado:** propuesto
- **Fecha:** 2026-11-30
- **Decisión relacionada:** #96

## Contexto

La persona necesita una rutina temporal para 1–3 grupos musculares sin alterar su plan ni su
próxima sesión. La sesión debe guardarse en el historial, reanudarse, abandonarse y
descartarse, y ejecutarse con la misma pantalla guiada.

El modelo anterior no lo permitía: `workout_session.plan_day_id` era obligatorio y
`exercise_log.plan_exercise_id` también. Una sesión libre no tiene día de plan ni ejercicio
planificado. Además, la prescripción vivía solo en `plan_exercise`.

## Decisión

1. **Una sola tabla de sesiones.** `workout_session` gana:
   - `kind` (`plan` | `free`, por defecto `plan`).
   - `plan_day_id` nullable. Un check exige día para `plan` y lo prohíbe para `free`.
   - `focus_muscles` (`text[]`, vacío en sesiones de plan).
   - `target_minutes` (tiempo pedido en una sesión libre).
   - Un check exige 1–3 músculos y `target_minutes` para `free`.
2. **Los logs guardan su prescripción cuando no hay plan.** `exercise_log.plan_exercise_id`
   pasa a nullable y se añade `exercise_log.prescription` (`jsonb`). Un check exige al menos
   una de las dos fuentes. La sesión guiada lee
   `exercise_log.prescription ?? plan_exercise.prescription`.
3. **Las consultas del plan filtran `kind = 'plan'`.** Una sesión libre no cuenta para días
   completados ni para la próxima sesión.
4. **La generación vive en `features/plans/domain/focused-session.ts`.** Reutiliza el perfil,
   la cascada de equipo, la disponibilidad y la movilidad del motor. Añade solo la selección
   por foco y los topes: 4 ejercicios para un grupo, 3 por grupo con dos, 2 por grupo con tres
   y 6 en total. No añade series por encima del perfil.
5. **El catálogo se amplía, no se relaja.** Se añaden ejercicios de peso corporal para cubrir
   cada grupo y nivel, y un test de CI verifica la invariante. Los nuevos ejercicios llevan
   `fuente`.
6. **`ENGINE_VERSION` sube a 4** porque el catálogo disponible cambia los planes nuevos. Los
   planes guardados siguen siendo documentos con su versión anterior.

## Alternativas consideradas

- **Tablas separadas `free_session` y `free_session_exercise`.** Evita columnas nullable, pero
  duplica el estado de progreso y obliga a una segunda rama en `session-state`, `completeSet`,
  `skipCurrentExercise` y la pantalla guiada. Más código y más superficie de error para una
  diferencia que es solo el origen de la prescripción.
- **Crear un `plan_day` oculto por sesión libre.** Contamina el plan, puede afectar a la
  próxima sesión y obliga a filtrar días especiales en todas las consultas. Se descarta.
- **No persistir la sesión libre.** Permitiría generar una sesión de un tirón, pero no
  reanudarla, abandonarla, descartarla ni usarla para el aviso de “entrenado ayer”. No cumple
  el requisito.
- **Guardar la prescripción en una tabla nueva solo para libres.** Añade una tabla y una unión
  más para un dato que ya es parte del log de ejecución. La columna nullable en `exercise_log`
  es más simple.

## Consecuencias

- `workout_session` y `exercise_log` tienen columnas nullable nuevas. Los checks impiden
  combinaciones incoherentes, pero la aplicación sigue siendo responsable de elegir la fuente
  correcta.
- Toda consulta que quiera “sesiones del plan” debe filtrar `kind = 'plan'`; las consultas
  actuales de días completados y sesión en curso ya lo hacen.
- Las sesiones libres abandonadas se conservan con `status = 'abandoned'` y no aparecen como
  activas.
- El catálogo crece a 64 ejercicios. Los planes nuevos pueden elegir ejercicios nuevos; los
  viejos no se recalculan.
- El test de invariante por músculo y nivel puede fallar si se elimina o sube de nivel un
  ejercicio sin equipo; es intencional.

## Cuándo se revisa

- Si aparece un historial visual que necesite más metadatos de la sesión libre.
- Si se quiere limitar el número de sesiones libres por semana o por día.
- Si el aviso de “entrenado ayer” necesita zona horaria configurable por perfil.
