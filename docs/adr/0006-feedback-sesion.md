# ADR 0006 — Feedback de sesión en una tabla aparte

- **Estado:** aceptado
- **Fecha:** 2026-12-03
- **Decisión relacionada:** #107

## Contexto

Al terminar una sesión queremos saber cómo fue de dura y si hubo molestias. Es un dato
opcional, editable y sensible: no todas las sesiones lo tendrán y una molestia apunta a un
ejercicio concreto. La progresión del plan lo usará más adelante, pero el feedback debe poder
guardarse y borrarse sin tocar el historial de ejecución.

## Decisión

1. **Tabla `session_feedback` 1:1 opcional con `workout_session`.** Una fila por sesión, con
   `unique(workout_session_id)`. Sin fila significa «no respondió».
2. **Cuelga del usuario y de la sesión con `ON DELETE CASCADE`.** El ejercicio de la molestia
   usa `ON DELETE SET NULL`; la sesión y el usuario se borran con la cuenta.
3. **Dureza y molestia son columnas separadas.** `difficulty` es un enum
   (`easy`, `just_right`, `too_hard`) y `had_discomfort` un booleano nullable. Un `check`
   exige al menos una respuesta y que el ejercicio solo exista si hubo molestia.
4. **Las sesiones libres solo guardan dureza.** No alimentan la progresión; pedir además una
   molestia sería recolectar un dato de salud que no se usa.
5. **El consentimiento `health_data` sube a v2.** El texto v1 no mencionaba dureza ni
   molestias. Quien ya aceptó v1 vuelve a aceptar; no se reescriben aceptaciones antiguas.

## Alternativas consideradas

- **Columnas en `workout_session`.** Habría muchas columnas nulas y mezclaría ejecución con
  feedback. La tabla aparte deja claro que el feedback es opcional y permite evolucionarlo.
- **Una tabla por tipo de feedback.** Duplica la relación 1:1 y no aporta nada para dos
  preguntas.
- **Texto libre de molestia.** Añade dato cualitativo difícil de mostrar y de borrar; el
  ejercicio concreto basta para la primera iteración.
- **No versionar el consentimiento.** El texto vigente no cubre estos datos; se descarta.

## Consecuencias

- El borrado de cuenta arrastra `session_feedback` sin una consulta adicional.
- La lectura y la escritura filtran por `user_id`; la sesión debe estar `completed` y el
  ejercicio debe pertenecer a esa sesión.
- Los planes antiguos no cambian. El feedback empieza a existir desde esta versión.
- Si más adelante se pide detalle de la molestia, se añade una columna, no se reinterpretan
  las existentes.

## Cuándo se revisa

- Si la progresión necesita más señal que dureza y molestia.
- Si se quiere permitir borrar el feedback sin borrar la cuenta.
