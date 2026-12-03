# Modelo de datos inicial

> **Estado:** implementado · **Issue:** #2 · **Implementación:**
> `app/features/*/data/schema.ts` y las migraciones de `drizzle/` (`0000`–`0013`). Este
> documento no contiene SQL.

Diseño del MVP según el brief (§3). El objetivo es que quepa en PostgreSQL sin tablas de más
y que los datos de salud se puedan borrar en bloque cuando alguien elimine su cuenta.

## 1. Diagrama

```mermaid
erDiagram
    user ||--|| profile : "tiene"
    user ||--o{ consent : "acepta"
    user ||--|| health_screening : "responde"
    user ||--o{ plan : "genera"
    user ||--o{ workout_session : "realiza"
    user ||--o{ session_feedback : "escribe"

    plan ||--o{ plan_day : "organiza"
    plan_day ||--o{ plan_exercise : "contiene"
    exercise ||--o{ plan_exercise : "se usa en"
    exercise ||--o| exercise : "regresión de"

    plan_day ||--o{ workout_session : "se entrena en"
    workout_session ||--o{ exercise_log : "registra"
    workout_session ||--o| session_feedback : "recibe"
    plan_exercise ||--o{ exercise_log : "se ejecuta en"
    exercise ||--o{ session_feedback : "señala"

    user {
        text id PK
        text email UK
        text name
        boolean email_verified
    }
    profile {
        text user_id PK
        text preferred_name
        text address_form
        date birth_date
        int height_cm
        numeric weight_kg
    }
    plan {
        text id PK
        text user_id FK
        text status
        text mode
        text engine_version
    }
    plan_day {
        text id PK
        text plan_id FK
        int day_index
        text category
    }
    plan_exercise {
        text id PK
        text plan_day_id FK
        text exercise_id FK
        int position
        int sets
        text intensity_type
    }
    exercise {
        text id PK
        text slug UK
        text name
        text equivalence_group
        text source
    }
    workout_session {
        text id PK
        text user_id FK
        text kind
        text plan_day_id FK
        text_array focus_muscles
        int target_minutes
        text status
        timestamptz started_at
    }
    exercise_log {
        text id PK
        text workout_session_id FK
        text plan_exercise_id FK
        text exercise_id FK
        jsonb prescription
        text status
        int perceived_effort
    }
    session_feedback {
        text id PK
        text user_id FK
        text workout_session_id FK
        text difficulty
        boolean had_discomfort
        text discomfort_exercise_id FK
    }
```

Tablas de Better Auth omitidas del diagrama para no ensuciarlo: `session`, `account` y
`verification` cuelgan de `user` y las genera su CLI. No se modifican a mano salvo por
`additionalFields` documentados.

## 2. Entidades

### Autenticación (Better Auth)

| Tabla | Campos clave | Notas |
|---|---|---|
| `user` | `id`, `name`, `email` (único), `emailVerified`, `image`, timestamps | `name` es el nombre de la cuenta; **no** se usa para saludar |
| `session` | `id`, `token`, `userId`, `expiresAt`, `ipAddress`, `userAgent` | Sesión de login, no de entrenamiento |
| `account` | `id`, `providerId`, `accountId`, `userId`, `password` | Correo y contraseña en el MVP |
| `verification` | `id`, `identifier`, `value`, `expiresAt` | Recuperación de contraseña |

### `profile` — 1:1 con `user`

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | text PK, FK → `user.id` | `ON DELETE CASCADE` |
| `preferred_name` | text, not null | Obligatorio en onboarding; editable en el perfil |
| `address_form` | enum: `neutral`, `feminine`, `masculine` | Por defecto `neutral` |
| `birth_date` | date | Necesario para la regla de mayores de 18 años |
| `height_cm` | integer | Solo para IMC; nullable hasta completarlo |
| `weight_kg` | numeric(5,1) | Dato de la persona, no una prescripción; nullable |
| timestamps | | `created_at`, `updated_at` |

### `consent`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | text PK | |
| `user_id` | text FK | `ON DELETE CASCADE` |
| `kind` | enum: `health_data`, `safety_notice` | Aviso de seguridad (§3.10) y tratamiento de datos (§8) |
| `version` | text | Versión del texto aceptado |
| `accepted_at` | timestamptz | Se guarda la fecha, como pide el brief |

Un registro por aceptación; si el texto cambia de versión, se vuelve a pedir.

### `health_screening` — 1:1 con `user`

| Campo | Tipo | Notas |
|---|---|---|
| `user_id` | text PK, FK | `ON DELETE CASCADE` |
| `answers` | jsonb | Respuestas del PAR-Q validadas con Zod |
| `questionnaire_version` | text | Permite reinterpretar respuestas viejas |
| `needs_medical_clearance` | boolean | Derivado de `answers`; se guarda para consultar rápido |
| `answered_at` | timestamptz | |

Se guarda como `jsonb` porque el cuestionario evoluciona y no se consulta por campo. La
regla que lo interpreta vive en `onboarding/domain`.

### `exercise` — catálogo curado

| Campo | Tipo | Notas |
|---|---|---|
| `id` | text PK | |
| `slug` | text único | Estable para seeds e i18n futuro |
| `name` | text | |
| `primary_muscles` | enum[]: `chest`, `back`, `shoulders`, `biceps`, `triceps`, `quads`, `hamstrings`, `glutes`, `calves`, `core` | Foco del día y agrupación |
| `secondary_muscles` | enum[] | Mismo vocabulario |
| `equipment` | text[] | Claves cerradas de equipo |
| `place` | enum: `home`, `gym`, `outdoor` | |
| `level` | enum: `beginner`, `intermediate`, `advanced` | |
| `measure` | enum: `reps`, `seconds` | Los isométricos se prescriben por tiempo |
| `tips` | text[] | Ejecución y prevención de lesiones |
| `contraindications` | text[] | |
| `equivalence_group` | text | Base del modo flexible (§3.7) |
| `mobility_phase` | text: `warmup`, `cooldown`, nullable | Solo la movilidad; define el bloque de la sesión |
| `regression_id` | text FK → `exercise.id` | Alternativa para ejercicios complejos (§3.9) |
| `is_complex` | boolean | Habilita el botón "no me siento cómodo" |
| `source` | text, not null | Guía u organismo que lo respalda; obligatorio |
| `source_url` | text | Opcional, para trazabilidad |

Sin `source` no hay ejercicio. El seed es un archivo versionado en git.

### `plan`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | text PK | |
| `user_id` | text FK | `ON DELETE CASCADE` |
| `status` | enum: `active`, `archived` | Un solo `active` por persona |
| `goal` | enum: `general_health`, `fat_loss`, `strength`, `endurance` | Perfiles de [`motor-de-planes.md`](product/motor-de-planes.md) |
| `experience_level` | enum | |
| `days_per_week` | integer | 2–5 |
| `session_minutes` | integer | |
| `place` | enum | |
| `equipment` | text[] | |
| `limitations` | text | Texto libre de la persona |
| `mode` | enum: `strict`, `flexible` | |
| `inputs_snapshot` | jsonb | Copia de las entradas del formulario |
| `engine_version` | text | Permite saber con qué reglas se generó |
| `warnings` | jsonb | Avisos tipados del motor (`missing_pattern`, `session_too_short`…) |
| `source_plan_id` | text FK → `plan.id`, nullable | Linaje de una regeneración; `ON DELETE SET NULL` |
| `regeneration_kind` | enum `renew` / `adjust`, nullable | Puerta de entrada de la regeneración |
| `progression_snapshot` | jsonb, nullable | Feedback, mayoría, palanca, rotación, exclusiones y avisos |
| `created_at` | timestamptz | |

`inputs_snapshot` y `engine_version` son la decisión importante: un plan es un documento
generado, no una vista recalculada. Si cambian las reglas, los planes viejos siguen siendo
legibles. `progression_snapshot` guarda la evidencia exacta de una regeneración para que la
vista previa y el plan guardado sean auditables; no se recalcula después.

Al regenerar, el plan activo pasa a `archived` y el nuevo se crea en la misma transacción.
`source_plan_id` apunta al anterior; los planes y sesiones antiguos no se reescriben.

### `plan_day`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | text PK | |
| `plan_id` | text FK | `ON DELETE CASCADE` |
| `day_index` | integer | 1–7, relativo a la semana |
| `category` | text | `full_body`, `upper`, `lower`, `push_quads`, `pull_posterior`, `legs_shoulders_core`, `cardio` |
| `is_rest` | boolean | |

### `plan_exercise`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | text PK | |
| `plan_day_id` | text FK | `ON DELETE CASCADE` |
| `exercise_id` | text FK → `exercise` | `ON DELETE RESTRICT`: el catálogo no se borra |
| `position` | integer | Orden dentro del día |
| `prescription` | jsonb | Unión discriminada: fuerza (series/rango de reps/RIR/descanso), isométrico (series/rango de segundos/descanso), cardio (minutos) o movilidad (series/rango de segundos/descanso) |

La prescripción va en `jsonb` porque tiene cuatro formas distintas; llenar la tabla de columnas
nulas por tipo no aportaba nada. Las repeticiones y los segundos son rangos (`{min,max}`). No existe ninguna columna de peso ni de carga: es una
decisión de diseño, no un olvido.

### `workout_session`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | text PK | |
| `user_id` | text FK | `ON DELETE CASCADE`; redundante a propósito para autorizar rápido |
| `kind` | enum: `plan`, `free` | `plan` por defecto; `free` es una sesión libre |
| `plan_day_id` | text FK, nullable | Obligatorio para `plan`; nulo para `free` |
| `focus_muscles` | text[] | Grupos elegidos en una sesión libre; vacío en el plan |
| `target_minutes` | integer, nullable | Tiempo pedido en una sesión libre |
| `status` | enum: `in_progress`, `completed`, `abandoned` | |
| `started_at`, `completed_at` | timestamptz | |

Se llama `workout_session` y no `session` para no chocar con la sesión de Better Auth ni con
la idea de "sesión de entrenamiento" del producto en el código. Las sesiones libres no cuentan
para días completados ni para la próxima sesión; las consultas del plan filtran
`kind = 'plan'`.

Descartar una sesión —del plan o libre— la deja en `abandoned`; **no** borra sus
`exercise_log`. Una sesión del plan descartada deja su día pendiente: las consultas de
finalización solo miran `status = 'completed'`, así que el día vuelve a ser «la próxima
sesión» y sigue disponible para intercambiarse.

**Semanas del historial.** El historial no se guarda en una tabla aparte: se deriva de
`workout_session`. La semana empieza el **lunes a las 00:00 en la zona horaria IANA de la
persona** (por defecto `America/Bogota` si no se puede resolver). Una sesión se asigna a la
semana de la fecha local de su `completed_at`. Las sesiones planificadas de cada semana salen
de `plan.days_per_week` del plan que estaba vigente al cierre de esa semana, aunque después
se haya archivado; por eso el historial conserva los planes archivados. Las sesiones
`abandoned` o `in_progress` no cuentan, y las libres se muestran aparte. El total de sesiones
completadas se calcula sobre `workout_session`, sin duplicar datos.

### `exercise_log`

| Campo | Tipo | Notas |
|---|---|---|
| `id` | text PK | |
| `workout_session_id` | text FK | `ON DELETE CASCADE` |
| `plan_exercise_id` | text FK, nullable | Ejercicio planificado; nulo en sesiones libres |
| `exercise_id` | text FK → `exercise` | Ejercicio realmente hecho; cambia si se usa la regresión |
| `prescription` | jsonb, nullable | Copia de la prescripción en sesiones libres; en el plan se lee de `plan_exercise` |
| `position` | integer | Copia del orden al momento de entrenar |
| `status` | enum: `pending`, `done`, `skipped` | |
| `sets_completed` | integer | Series hechas del ejercicio; permite retomar a media serie |
| `completed_at` | timestamptz | |
| `perceived_effort` | integer 1–10 | Opcional, lo que la persona quiera registrar |
| `reps_in_reserve` | integer | Opcional |
| `note` | text | |

El progreso de una sesión **se deriva** de estos registros: el ejercicio actual es el primer
`pending` y la serie actual sale de `sets_completed`. No se guarda un puntero aparte que pueda
desincronizarse. La finalización por día se consulta desde `workout_session.status` y
`plan_day_id`, sin una tabla extra de semanas.

### `session_feedback` — 1:1 opcional con una sesión completada

| Campo | Tipo | Notas |
|---|---|---|
| `id` | text PK | |
| `user_id` | text FK | `ON DELETE CASCADE`; redundante para autorizar rápido |
| `workout_session_id` | text FK, único | `ON DELETE CASCADE`; una fila por sesión |
| `difficulty` | enum: `easy`, `just_right`, `too_hard` | Nullable si solo se respondió la molestia |
| `had_discomfort` | boolean | Nullable si no se respondió |
| `discomfort_exercise_id` | text FK → `exercise` | `ON DELETE SET NULL`; debe ser un ejercicio de la sesión |
| `created_at`, `updated_at` | timestamptz | Editar actualiza `updated_at` |

Sin fila significa «no respondió». Un `check` exige al menos una respuesta y que el ejercicio
de la molestia solo exista cuando `had_discomfort = true`. Las sesiones libres solo guardan
`difficulty`; no alimentan la progresión. Es dato de salud: se cubre con el consentimiento
`health_data` v2 y se borra con la cuenta.

## 3. Índices y restricciones

- `user.email` único; `exercise.slug` único.
- Índice parcial único para "un plan activo por usuario":
  `create unique index on plan (user_id) where status = 'active'`.
- `plan (user_id)`, `plan_day (plan_id)`, `plan_exercise (plan_day_id, position)`,
  `workout_session (user_id, status)`, `exercise_log (workout_session_id, position)`.
- `check` de rango: `days_per_week between 2 and 5`, `perceived_effort between 1 and 10`,
  `sets > 0`, `reps > 0`.
- Checks de sesiones: una sesión `plan` exige `plan_day_id`; una `free` lo deja nulo y exige
  1–3 `focus_muscles` y `target_minutes`. Un `exercise_log` debe tener `plan_exercise_id` o
  `prescription`.
- Toda FK de datos personales usa `ON DELETE CASCADE` para que borrar la cuenta borre el
  rastro; `exercise` y su catálogo quedan fuera (son datos públicos del producto).

## 4. Qué no se guarda

- El **IMC** no se almacena: se calcula desde `height_cm` y `weight_kg` cada vez que se
  muestra, con la regla de `bmi/domain`. Guardarlo invita a usarlo como diagnóstico.
- **Progresión automática entre semanas**: no hay tabla de semanas ni de cargas.
- **Nutrición, pagos, notificaciones, social, videos**: fuera del MVP (§2 del brief).
- **Historial de cambios de perfil**: no hay auditoría en el MVP; solo `updated_at`.

## 5. Privacidad

Datos sensibles: `health_screening.answers`, `profile.birth_date`, `profile.weight_kg`,
`profile.height_cm`, los registros de esfuerzo y `session_feedback` (dureza y molestias). Se
recolectan solo si son necesarios para el plan y su ajuste, se explican en el onboarding y se
borran con la cuenta. Ninguna consulta los expone a otra persona: no hay endpoints públicos
que lean estas tablas.

## 6. Decisiones abiertas

1. ¿Un plan archivado debe conservar sus `workout_session` si el plan se regenera? Propuesta:
   sí, se archiva el plan y se conserva el historial.
2. ¿El cuestionario de salud se puede repetir? Propuesta: solo si cambia de versión o si la
   persona lo pide; el MVP guarda una respuesta vigente.
3. ¿`limitations` como texto libre o lista cerrada? Propuesta: texto libre con un aviso de
   que no sustituye una valoración médica; convertirlo en lista es trabajo de una segunda
   iteración.
4. ~~¿Borrado de cuenta inmediato o con 30 días de gracia?~~ **Resuelto:** borrado inmediato
   con confirmación explícita (brief §8).
