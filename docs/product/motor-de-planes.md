# Motor de planes — reglas de dominio

> **Estado:** vigente · **Fecha:** 2026-12-03 · **Decisión:** dev-plague · **Issue:** #55,
> actualizado por #85, #96 y #108
>
> Documento canónico de los perfiles, la segmentación, la movilidad y la cascada del motor. El
> brief (§3.11) lo resume y enlaza; el [ADR 0003](../adr/0003-perfiles-del-motor.md) explica por
> qué los perfiles son datos y el [ADR 0004](../adr/0004-segmentacion-dias.md) la segmentación.
> Los números son **puntos de partida razonables, no verdades**: deben revisarse con un
> profesional (fisioterapeuta o licenciado en deporte) antes del lanzamiento.

## Principio general

Las reglas del motor son **datos tipados**, no lógica dispersa en el código. Así el motor es
testeable y un profesional puede revisar los números sin leer TypeScript.

- Los perfiles viven como constantes tipadas, validadas con Zod, cada una con su campo `fuente`.
- La generación del plan es **lógica pura** en `features/plans/domain/` (sin React ni base de datos).
- Los valores de este documento se revisan con un profesional antes del lanzamiento.

## 1. Objetivo → volumen e intensidad

### 1.1 Cuatro objetivos, cada uno como un perfil

Todos los perfiles comparten los mismos parámetros: días de fuerza, series × repeticiones,
repeticiones en reserva (RIR), descanso y carga de cardio.

| Objetivo | Fuerza | Series × reps | RIR | Descanso | Cardio |
|---|---|---|---|---|---|
| Salud general | 2-3 días | 2 × 10-15 | 3-4 | 60-90 s | Ligero/moderado, progresivo hasta 150 min/semana |
| Perder grasa | 2-3 días | 2-3 × 10-15 | 2-3 | 45-75 s | Moderado, 2-3 días |
| Fuerza / músculo | 3 días | 2-3 × 8-12 | 2-3 | 90-120 s | Ligero, 1-2 días |
| Resistencia | 2 días | 1-2 × 12-15 | 3 | 45-60 s | Mayoría del plan, progresión por tiempo |

Cada perfil lleva `fuente`: OMS para el cardio, ACSM para la fuerza.

### 1.2 Reglas de aplicación

1. **El nivel es un modificador, no un perfil aparte.** Un principiante tiene una serie menos,
   +1 RIR (sin pasar de 5), +15 s de descanso y **nunca** recibe ejercicios marcados como
   complejos.
2. **Nadie entrena al fallo en el MVP.** El RIR mínimo es 2.
3. **Cardio por "prueba del habla"**: moderado = puedes hablar pero no cantar. No se pide
   medir pulso.
4. **Tiempo → cantidad de ejercicios.** El costo de un ejercicio es
   `series × (tiempo de la serie + descanso)`. El calentamiento y el enfriamiento son pasos
   reales de 5 min cada uno (§1.4); su tiempo se descuenta del disponible y se añaden
   ejercicios principales hasta llenar lo que queda. Si no caben los principales, se recortan
   ellos, nunca la movilidad.
5. **Cobertura antes que cantidad.** Primero se cubren los patrones de movimiento (empuje,
   tirón, pierna, bisagra de cadera, core) y solo después se rellena.
6. **Reparto por días.** Cada día tiene una plantilla con patrones y foco muscular (ver
   §1.3). Nunca se repite el mismo ejercicio dentro de un día.
7. **Repeticiones por rango e isométricos por tiempo.** La fuerza se prescribe con el rango
   del perfil (p. ej. 10-15), no con una cifra fija. Los ejercicios isométricos se prescriben
   en segundos (rango `isometricSeconds` del perfil) y su descanso se limita a 45 s.
8. **Honestidad con "perder grasa".** Ese resultado depende sobre todo de la alimentación,
   que está fuera de alcance. Trainerbot debe decirlo y no prometer reducción localizada.
9. **Sin kilos.** La intensidad se comunica siempre con esfuerzo percibido o RIR
   (brief, §3.8).


### 1.3 Segmentación por días

| Días | Plantillas |
|---|---|
| 2 | Cuerpo completo A y B: misma cobertura (empuje, tirón, pierna, bisagra, core) con ejercicios distintos |
| 3 | Empuje + cuádriceps · Tirón + cadena posterior · Piernas + hombros + core |
| 4 | Torso A · Pierna A · Torso B · Pierna B (variantes con otro foco y otros ejercicios) |
| 5 | Empuje + cuádriceps · Tirón + cadena posterior · Piernas + hombros + core · Torso accesorio · Cardio |

- **Foco muscular.** Cada hueco de la plantilla declara patrón y grupos objetivo. El foco
  solo ordena candidatos: si no hay ejercicio de ese grupo, la cascada sigue con el patrón.
- **Variación A/B.** El selector rota entre ejercicios del mismo nivel para el mismo hueco,
  de forma determinista. Si el equipo no da alternativas, se repite el único válido.
- **Cardio.** Se mantiene al final de un día de fuerza si sobran ≥10 min (máximo 20) y ocupa
  el quinto día cuando hay cinco. No se añade en más días que `cardio.sessionsPerWeek.max`
  del perfil, contando también el día dedicado; el volumen sigue saliendo del perfil.
- **Modo flexible.** Un cambio exige mismo grupo de equivalencia **y** que el candidato
  pertenezca al foco muscular del día. En movilidad, además, se conserva la misma fase
  (`warmup` con `warmup`, `cooldown` con `cooldown`).
- **Reordenar días.** En modo flexible se pueden intercambiar dos días pendientes. Solo cambia
  su orden: las prescripciones y la cobertura de cada día se conservan. Los días completados
  no se mueven y la próxima sesión sigue siendo el primer día pendiente del orden actual. Un
  aviso orientativo señala músculos principales repetidos entre días consecutivos, sin
  bloquear el cambio.

### 1.4 Calentamiento y enfriamiento

Cada día de entrenamiento —incluido el día dedicado a cardio— abre con un bloque de
calentamiento y cierra con uno de enfriamiento. No son un descuento teórico: son pasos que la
persona ve y puede completar en la sesión guiada.

- **Composición.** Dos pasos de movilidad por bloque, cada uno de 2 series × 60 s con 15 s de
  descanso: `2 × (2 × (60 + 15)) = 300 s = 5 min` por bloque. Los dos bloques suman 10 min y
  ese es el tiempo que se descuenta de `session_minutes`.
- **Catálogo.** Toda entrada con `equivalence_group = mobility` declara `mobility_phase`
  (`warmup` o `cooldown`), es de nivel principiante, no usa equipo y lleva `fuente`. El
  calentamiento cubre cadera, tobillo, hombro y columna torácica; el enfriamiento, isquiotibiales,
  gemelos, pecho y espalda.
- **Selección por foco.** Los pasos se clasifican por tren (inferior: cuádriceps, isquiotibiales,
  glúteos y gemelos; superior: pecho, espalda, hombros, bíceps y tríceps; el core no decide). Si
  el foco del día toca un tren, el bloque incluye un paso de ese tren; si toca los dos, incluye
  uno de cada uno; si toca solo uno, los dos pasos salen de ese tren. Dentro del tren se
  ordenan por coincidencias con el foco, luego por la movilidad ancla (cadera, hombro,
  isquiotibiales o pecho) y, en empate, por `slug`. Así un día de pierna calienta cadera y
  tobillo, y uno de torso completo, hombro y columna torácica.
- **Lesiones y compatibilidad.** Antes de elegir se aplica la misma cascada (lugar, equipo,
  nivel y limitaciones). Una movilidad contraindicada nunca se selecciona. Si falta un paso de
  un tren, se completa con otro paso compatible de la misma fase; si no queda ninguno, el
  motor emite `missing_mobility` y no inventa movilidad.
- **Presupuesto.** La movilidad se elige antes del trabajo principal. Si el tiempo no alcanza,
  se recortan ejercicios principales o cardio, nunca el calentamiento ni el enfriamiento.
- **Sesión guiada.** Son pasos normales, en orden (calentamiento primero, enfriamiento al
  final). La interfaz los recomienda y permite omitirlos, pero el motor no los elimina del plan.

### 1.5 Sesión libre enfocada

Una **sesión libre** es temporal: la persona elige de 1 a 3 grupos musculares y el tiempo que
tiene (por defecto, el de su plan) para entrenar solo eso. No modifica el plan ni cambia cuál
es la próxima sesión; se guarda como una sesión aparte, con `kind = free`.

- **Mismo motor.** Usa el perfil del objetivo, el modificador de nivel, la cascada de equipo,
  las limitaciones y la exclusión de complejos para principiantes. No cambia las reglas de
  seguridad ni las prescripciones del perfil.
- **Selección.** Cada ejercicio principal debe tener al menos uno de los grupos elegidos
  entre sus músculos principales. Se prefieren patrones distintos antes de repetir el mismo
  grupo de equivalencia y se evita repetir un ejercicio.
- **Topes.** 1 grupo: máximo 4 ejercicios. 2 grupos: máximo 3 por grupo y 6 en total. 3
  grupos: máximo 2 por grupo y 6 en total. Mínimo 1 por grupo cuando el tiempo alcanza. Nunca
  se añaden series por encima del perfil para llenar el tiempo.
- **Tiempo.** Si el tiempo pedido supera lo que permiten los topes, la sesión sale más corta y
  se avisa con la duración estimada. Si no cabe un ejercicio de un grupo, se avisa y no se
  inventa una sesión incompleta sin decirlo.
- **Movilidad.** Calentamiento y enfriamiento se eligen por los grupos seleccionados: si el
  foco es de tren inferior, ambos pasos son de ese tren; si es mixto, un paso de cada tren.
- **Historial.** Si un grupo elegido se entrenó hoy o ayer, se muestra un aviso suave y no
  bloqueante. Se consideran solo ejercicios de fuerza o isométricos con estado `done` en
  sesiones completadas; la movilidad y el cardio no cuentan como foco.
- **Invariante del catálogo.** Cada grupo muscular tiene al menos un ejercicio de fuerza o
  isométrico sin equipo para cada nivel (principiante, intermedio y avanzado). El test falla
  en CI si falta una combinación. Los ejercicios nuevos llevan `fuente`.
- **Isométricos.** Se prescriben por tiempo, nunca por repeticiones.

### 1.6 Progresión y regeneración manual

Renovar y Ajustar son acciones **manuales**; el motor nunca regenera solo. Renovar usa el
feedback de las sesiones completadas del plan activo; Ajustar usa los datos editados por la
persona y no aplica una palanca de progresión. Los dos comparten el mismo generador, la
cascada de equipo, la movilidad y las reglas de seguridad.

- **Disponibilidad.** Renovar se abre a los **14 días** desde `plan.created_at`; a los **28**
  la UI sugiere revisarlo. Ajustar está siempre disponible.
- **Evidencia.** Solo cuentan las sesiones `kind = 'plan'` y `status = 'completed'` del plan
  activo que tengan feedback. Las sesiones sin feedback no cuentan como respuesta.
- **Mayoría de dureza.** Fácil → aplica una palanca; justo → rota variantes A/B sin subir
  volumen; muy duro → no progresa; sin feedback → rota A/B. En empate gana la opción más
  conservadora: muy duro > justo > fácil.
- **Molestias.** Si un mismo ejercicio aparece con molestia en **2 o más sesiones** del plan
  actual, el plan nuevo usa su regresión si existe y es compatible; si no, lo excluye. En
  ambos casos no aplica palanca y emite `discomfort_regression` o `discomfort_excluded`.
- **Una sola palanca por renovación**, en este orden:
  1. **+1 serie** por ejercicio de fuerza o isométrico, hasta `profile.sets.max` y respetando
     el tiempo de la sesión.
  2. **−1 RIR** por ejercicio de fuerza, sin bajar de 2 ni de `profile.rir.min`.
  3. **Variante más exigente** del mismo grupo de equivalencia, si su nivel no supera el de la
     persona y el ejercicio es compatible con lugar, equipo y limitaciones.
  4. **Parte alta del rango de repeticiones**: `{min: ceil((min + max) / 2), max}`.
  Si la palanca elegida no cambia nada, se prueba la siguiente; nunca se aplican dos.
- **Rotación A/B.** Cambia la variante determinista de cada día sin tocar series, RIR ni
  repeticiones.
- **Snapshot.** El plan guarda `source_plan_id`, `regeneration_kind` y
  `progression_snapshot` con el resumen del feedback, la mayoría, la palanca real, la rotación,
  las exclusiones/regresiones y los avisos. `engine_version` sube a **5**.
- **Transacción.** Al confirmar se archiva el plan activo y se crea el nuevo en la misma
  transacción. Los planes y las sesiones antiguas no se reescriben.

Los valores (14/28 días, +1 serie, −1 RIR, umbral de 2 molestias) son **provisionales** y se
revisan con un profesional antes del lanzamiento junto con el resto de los perfiles. La
progresión por volumen/intensidad se apoya en ACSM, *Guidelines for Exercise Testing and
Prescription*, 11.ª ed.; el marco general de actividad física, en la OMS (2020).

## 2. El equipo disponible no alcanza para completar un día

### 2.1 Invariante del catálogo

**Cada patrón de movimiento debe tener al menos un ejercicio sin equipo**, para cada nivel
aplicable. Se verifica con un test en el CI: si el catálogo rompe la invariante, el build falla.
Así un día nunca queda imposible de armar por falta de opciones.

El test vive en `app/features/exercises/domain/catalog-invariant.test.ts` y comprueba, además,
que cada grupo de equivalencia tenga al menos dos ejercicios.

### 2.2 Equipo simplificado

Lista cerrada: `ninguno`, `mancuernas`, `bandas`, `barra de dominadas`, `banco o silla`,
`cuerda`, `gimnasio completo`. "Gimnasio completo" implica todo lo anterior. `ninguno` admite
objetos de casa que no son equipo de entrenamiento, como una toalla.

### 2.3 Cascada por cada hueco del día

0. **Antes de la cascada**, filtrar los ejercicios incompatibles con las lesiones o
   limitaciones declaradas.

Luego, para cada patrón de movimiento que falte cubrir, probar en orden:

1. Otro ejercicio del mismo **grupo de equivalencia** que use el equipo disponible.
2. Una **regresión o progresión** del mismo patrón, respetando el nivel.
3. La **versión de peso corporal** del patrón.
4. Si el patrón no se puede cubrir, **sustituirlo por un patrón cercano o dejarlo fuera**.
   Nunca inventar ejercicios inseguros. Se registra un aviso.

### 2.4 Reglas adicionales

- **Mejor una sesión corta que inflar el volumen.** No se superan los topes del perfil para
  llenar el tiempo. Si sobra tiempo, se añade cardio; la movilidad ya tiene su bloque fijo y
  no se llena con series extra.
- **Mínimo útil**: si la sesión queda por debajo de unos 20 minutos, se comunica a la persona
  con honestidad.

### 2.5 Avisos al usuario

El motor devuelve el plan junto con una lista de `avisos` tipada. La UI los muestra con el
tono cercano y sincero de Trainerbot. Ejemplo:

> "Con tu equipo no pude incluir un ejercicio de tirón; te dejé uno de peso corporal para
> la espalda. Una barra de dominadas te abriría más opciones."

## 3. Pruebas obligatorias (Vitest)

- Cada combinación objetivo × nivel produce un plan válido (series, reps y RIR dentro del perfil).
- El presupuesto de tiempo se respeta y nunca se supera el volumen máximo del perfil.
- Un principiante nunca recibe ejercicios marcados como complejos.
- Cada paso de la cascada: sustitución por equivalencia, por regresión, por peso corporal
  y omisión con aviso.
- Las lesiones declaradas excluyen los ejercicios contraindicados **antes** de la cascada.
- Invariante del catálogo: todo patrón de movimiento tiene un ejercicio sin equipo.
- Segmentación: 2/3/4/5 días producen las plantillas de §1.3, sin repetir ejercicios.
- Todo día incluye calentamiento al inicio y enfriamiento al final; los dos bloques suman
  10 min y el tiempo total no supera `session_minutes`.
- Las lesiones declaradas excluyen la movilidad contraindicada y ningún paso de movilidad
  requiere equipo.
- Isométricos en segundos y fuerza con rangos de repeticiones.
- Casos límite: equipo `ninguno`, tiempo mínimo, 5 días por semana.
- Sesión libre: cada grupo muscular y nivel genera una sesión válida con equipo `ninguno`,
  dentro de los topes y del perfil.
- Sesión libre: el tiempo se acorta con aviso en vez de añadir series o ejercicios por encima
  de los topes.
- Sesión libre: lesiones excluidas, complejos fuera para principiantes y movilidad del tren
  elegido.
- Sesión libre: el aviso de «entrenado hoy/ayer» aparece solo para los grupos elegidos y no
  bloquea.
- Sesión libre: no toca `plan_day` y las consultas de finalización del plan solo miran
  sesiones `kind = 'plan'`.
- Progresión: cada palanca por separado, topes del perfil, caso «muy duro», exclusión o
  regresión por molestia, determinismo y diferencia entre Renovar y Ajustar.

## 4. Pendientes

Ninguno. Los avisos se guardan con el plan y el motor está implementado.

## 5. Fuentes

- OMS, *Directrices sobre actividad física y hábitos sedentarios* (2020), para el volumen de
  actividad aeróbica y de fortalecimiento.
- ACSM, *Guidelines for Exercise Testing and Prescription*, 11.ª ed., para fuerza, RIR,
  descansos y las recomendaciones de calentamiento y enfriamiento.
