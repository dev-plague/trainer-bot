# Trainerbot — Brief de producto

> **Estado:** vigente · **Última revisión:** 2026-11-30 · **Responsable:** dev-plague
>
> Este documento es la fuente de verdad del **qué** y el **por qué**. Cualquier cambio
> de alcance se hace por PR modificando este archivo (y, si es una decisión relevante,
> con un ADR en `docs/adr/`).

## 1. Problema y visión

Muchas personas quieren mejorar su físico y su salud, pero no se inscriben a un gimnasio
ni contratan un entrenador personal por vergüenza, falta de tiempo o de dinero.

Trainerbot es un entrenador personal sincero, cercano y con objetivos claros, que genera
un plan de entrenamiento ajustado a las necesidades de cada persona y la acompaña a
integrar el ejercicio en su rutina diaria.

**Trainerbot NO es una IA.** Es un programa determinista: recibe datos por formularios y
aplica reglas sobre un catálogo curado de ejercicios. No hay chat ni LLM. La interfaz debe
dejar esto claro para no generar falsas expectativas.

La aplicación es web, **mobile first** y responsive (debe verse bien también en desktop).

## 2. Alcance del MVP

**Criterio de éxito:** una persona nueva puede (1) registrarse y aceptar los avisos,
(2) indicar cómo quiere que Trainerbot se dirija a ella, (3) completar el formulario,
(4) ver su IMC explicado, (5) generar un plan y (6) completar una sesión ejercicio por
ejercicio.

**Estado:** el criterio se cumple y el MVP está entregado desde el 2026-11-13 (ver
[backlog](backlog.md)). Lo que queda no es alcance nuevo: es el
[despliegue](../deployment.md) y la revisión profesional del catálogo y del motor.

**Fuera de alcance del MVP:** IA o chat, nutrición, pagos, funciones sociales, videos,
notificaciones, **PWA con modo offline** (la app sí puede instalarse, sin service worker ni
caché), gamificación, multi-idioma (solo se centralizan los textos en un archivo), progresión
automática entre semanas, login social y recuperación de contraseña (requiere un proveedor de
correo).

## 3. Funcionalidades

### 3.1 Cuenta y autenticación
- La autenticación se implementa **con Better Auth**. No se escribe auth propia.
- MVP: correo y contraseña, con sesiones persistidas en PostgreSQL vía el adaptador de Drizzle.
- Las tablas de Better Auth conviven con las del dominio; el esquema se genera con su CLI
  y se versiona con las migraciones de Drizzle.
- Verificar siempre la documentación vigente de Better Auth antes de integrarla.

### 3.2 Trato personalizado
- En el onboarding, Trainerbot **pregunta cómo quiere la persona que se le llame** (nombre
  o apodo preferido). Es obligatorio y editable luego desde el perfil.
- Opcional: forma de trato en español (neutra, masculina o femenina). Por defecto, neutra,
  y los textos de la interfaz deben poder escribirse sin depender del género cuando sea posible.
- Todos los saludos y mensajes usan ese nombre preferido, no el de la cuenta.

### 3.3 Tono cercano
- Saludo según la hora **local del cliente** (Buenos días / Buenas tardes / Buenas noches),
  calculado en el navegador, no en el servidor.

### 3.4 Cuestionario de salud previo
- Cuestionario tipo PAR-Q (dolor de pecho, mareos, embarazo, condiciones cardíacas, etc.).
- Si alguna respuesta indica riesgo, Trainerbot recomienda consultar a un médico antes de
  generar el plan.

### 3.5 Índice de masa corporal (IMC)
- Solo para mayores de 18 años (para menores se usan percentiles; fuera del MVP). El MVP no
  atiende a menores: si el onboarding detecta menos de 18 años, se detiene con un mensaje
  claro y no guarda el perfil ni genera plan.
- Calcularlo, explicar qué es y sus límites (no distingue músculo de grasa).
- Mostrar el rango saludable para su estatura y una **meta intermedia realista**.
  Nunca una cifra "ideal" única.
- No debe empujar hacia abajo a quien ya está en rango normal.

### 3.6 Formulario del plan
Objetivo, nivel de experiencia, días por semana, duración por sesión, lugar
(aire libre / gimnasio / casa), equipo disponible, lesiones o limitaciones y modo
(estricto o flexible).

El plan segmenta los días por grupos musculares y patrones según cuántos días elija la
persona (2 cuerpo completo A/B; 3 empuje + cuádriceps, tirón + cadena posterior, piernas +
hombros + core; 4 torso/pierna con variantes; 5 añade cardio). El detalle está en
[motor-de-planes.md](motor-de-planes.md) §1.3.

### 3.7 Modo estricto y modo flexible
- **Estricto:** plan semanal fijo, sin cambios.
- **Flexible:** cada día define una *categoría* (p. ej. fuerza de tren superior, cardio) y
  la persona puede cambiar un ejercicio por otro del mismo **grupo de equivalencia**
  (caminar, trotar, saltar la cuerda, peso corporal, etc.) que además encaje en el foco
  muscular de ese día.
- **Intercambiar días (solo flexible):** la persona puede cambiar de lugar dos días
  pendientes. El contenido de cada día no cambia, solo su orden; los días completados no se
  mueven. Si tras el cambio dos días consecutivos comparten un grupo muscular principal, se
  avisa sin bloquear y se puede deshacer. La próxima sesión es el primer día pendiente según
  el orden actual.

### 3.8 Sesión guiada
Una pantalla por ejercicio con: nombre, músculos implicados, tips de ejecución y prevención
de lesiones, series y repeticiones (o tiempo en segundos para isométricos), y un botón
"Hecho, siguiente". Las repeticiones se muestran como rango (p. ej. 10-12).
- **Sin pesos en kg.** La intensidad se indica por esfuerzo percibido o repeticiones en
  reserva (p. ej. "termina con 2 repeticiones de reserva").
- La sesión abre con un calentamiento de 5 min y cierra con un enfriamiento de 5 min, ambos
  con pasos de movilidad reales. Se recomiendan y se pueden omitir; el motor no los elimina.
- El progreso de la sesión se guarda para poder retomarla.
- Salir de la pantalla **no** descarta la sesión: se puede continuar luego. Descartar es una
  acción explícita, con confirmación. En una sesión del plan, descartarla deja el día
  pendiente, no lo cuenta para la semana y conserva en el historial lo que ya se hizo.

### 3.9 Alternativa para ejercicios complejos
Botón "No me siento cómodo con este ejercicio o no lo ejecuto bien" que ofrece una
regresión (versión más fácil). Solo en ejercicios marcados como complejos
(dominada, flexión diamante, etc.).

### 3.10 Avisos de seguridad
- Aceptación explícita en el onboarding (se guarda la fecha).
- Línea fija en la pantalla de ejercicio y recordatorio al iniciar cada sesión.
- Mensaje: Trainerbot acompaña el proceso de cambio físico y personal, pero no es
  fisioterapeuta ni médico; ante cualquier molestia, acudir de inmediato a un especialista.

### 3.11 Reglas del motor de planes

El plan se genera con **perfiles por objetivo** (datos tipados con `fuente`), no con reglas
sueltas. La especificación completa —incluidos descansos, cascada de equipo, avisos y pruebas
obligatorias— está en [motor-de-planes.md](motor-de-planes.md).

| Objetivo | Fuerza | Series × reps | RIR | Cardio |
|---|---|---|---|---|
| Salud general | 2-3 días | 2 × 10-15 | 3-4 | Progresivo hasta 150 min/semana |
| Perder grasa | 2-3 días | 2-3 × 10-15 | 2-3 | Moderado, 2-3 días |
| Fuerza / músculo | 3 días | 2-3 × 8-12 | 2-3 | Ligero, 1-2 días |
| Resistencia | 2 días | 1-2 × 12-15 | 3 | Mayoría del plan, por tiempo |

Reglas que no se negocian:

- El nivel modifica el perfil (una serie menos, más RIR, más descanso); un principiante nunca
  recibe ejercicios complejos.
- Los días se segmentan por grupos musculares según cuántos elija la persona (ver §1.3 del
  documento del motor); los isométricos se prescriben en segundos.
- Cada sesión reserva 5 min de calentamiento y 5 de enfriamiento como pasos reales de
  movilidad elegidos por el foco del día. Ese tiempo se descuenta del trabajo principal; si
  no cabe, se recortan ejercicios principales, nunca el calentamiento ni el enfriamiento.
- Nadie entrena al fallo: RIR mínimo 2. La intensidad nunca se expresa en kilos.
- Si el equipo no alcanza, se prueba por orden: equivalencia con el equipo disponible,
  regresión o progresión, versión de peso corporal y, si nada encaja, se omite el patrón y se
  avisa. Nunca se inventa un ejercicio inseguro.
- Los números son un punto de partida y se revisan con un profesional antes del lanzamiento.

### 3.12 Sesión libre enfocada

- A veces la persona no quiere seguir la rutina del día: puede crear una **sesión libre**
  para 1–3 grupos musculares de la taxonomía del catálogo, con el tiempo que elija (por
  defecto, el de su plan).
- La sesión no modifica el plan ni la próxima sesión. Se guarda como sesión libre y se ejecuta
  con la misma pantalla guiada, con avisos de seguridad y progreso reanudable.
- Aplica el mismo perfil del objetivo y modificador de nivel, equipo con cascada, lesiones,
  exclusión de complejos para principiantes y movilidad específica de los grupos elegidos.
- Topes para no inflar volumen: 4 ejercicios para un grupo, 3 por grupo con dos, 2 por grupo
  con tres, y un máximo de 6 en total. Si el tiempo pedido supera lo razonable, la sesión se
  acorta y se avisa; nunca se añaden series por encima del perfil.
- Si un grupo elegido se entrenó hoy o ayer, se muestra un aviso suave y no bloqueante.
- Todo grupo muscular tiene al menos un ejercicio sin equipo para cada nivel; se verifica en
  CI. Los ejercicios isométricos se prescriben por tiempo.
- En cualquier modo del plan (estricto o flexible) se puede usar la sesión libre, porque no
  altera el plan.

### 3.13 App instalable (sin modo offline)

- La app se puede instalar desde el navegador con un manifiesto web (`standalone`, inicio en
  `/plan`) y un ícono coherente con la marca (T y punto terracota), incluida la versión
  *maskable* y `apple-touch-icon`.
- **No** hay service worker con caché ni funcionamiento offline: si se abre sin conexión, se
  comporta como una web normal. Esto no impide instalarla en Chrome, Edge o Safari.
- `theme-color` acompaña el modo claro y oscuro. La CSP permite el manifiesto y los íconos.
- La app se sirve por HTTPS; sin contexto seguro no se ofrece la instalación.

### 3.14 Feedback al terminar la sesión

- Al completar una sesión, el resumen ofrece un feedback **opcional** que nunca bloquea el
  cierre: dureza (fácil / justo / muy duro) y, en sesiones del plan, si hubo molestias y en
  qué ejercicio.
- Si hay molestia, se muestra el texto fijo: «Si es dolor, para ahí y consulta a un
  especialista. Trainerbot no es un servicio médico ni de fisioterapia». No se dan consejos de
  tratamiento ni diagnósticos.
- El feedback se puede omitir, guardar y editar. Las sesiones libres solo guardan la dureza y
  no alimentan la progresión.
- Es dato de salud: se explica en el consentimiento `health_data` (v2), se guarda solo para el
  plan y su ajuste y se borra con la cuenta.

### 3.15 Renovar y ajustar el plan

- **Renovar** es manual y usa el feedback de las sesiones completadas. Se abre a los 14 días
  y la app sugiere revisarlo a los 28. Aplica una sola palanca de progresión (+1 serie, −1 RIR,
  una variante más exigente o la parte alta de las repeticiones), nunca por encima del perfil.
- **Ajustar** permite editar objetivo, días, minutos, lugar, equipo y limitaciones y regenerar.
  No aplica una palanca de progresión; si se añaden limitaciones, avisa de que el filtro de
  contraindicaciones es aproximado y no clínico.
- Una mayoría de sesiones «muy duras» o una molestia repetida no progresa; la molestia repetida
  excluye el ejercicio o propone su regresión. Nunca se dan ejercicios complejos a
  principiantes.
- Antes de confirmar se muestra qué cambia respecto al plan anterior. El plan anterior se
  archiva y el nuevo se crea en la misma transacción; el historial y las sesiones no se tocan.
- La generación es determinista y guarda en el plan el resumen del feedback y la palanca
  aplicada. `engine_version` sube con cada cambio de reglas.

### 3.16 Tu progreso

- Desde la pantalla del plan se abre una vista simple de progreso. No añade otra pestaña a la
  barra inferior.
- Muestra las últimas 8 semanas con sesiones del plan completadas frente a las planificadas y
  las sesiones libres aparte; además, el total de sesiones completadas.
- La semana empieza el lunes a las 00:00 en la **zona horaria de la persona**. Las
  planificadas son las del plan vigente al cierre de cada semana; una sesión completada cuenta
  aunque el plan se haya regenerado a mitad de semana.
- Las sesiones descartadas no cuentan. Las barras son CSS, sin librería de gráficos.
- Tono honesto y sin juicio: «Esta semana llevas 2 de 3». Nada de rachas, medallas,
  comparaciones ni mensajes de culpa. Estado vacío amable.
- Se deriva de `workout_session`; no se duplica el historial en otra tabla.

## 4. Catálogo de ejercicios

- Curado a mano, en base de datos, con seed versionado en git.
- Cada ejercicio: nombre, músculos, tips, nivel, equipo, lugar, grupo de equivalencia,
  regresión opcional, bandera "complejo", contraindicaciones y `fuente`
  (guía u organismo que lo respalda: OMS, ACSM, etc.).
- La movilidad declara además su fase (`warmup` o `cooldown`). Las entradas de calentamiento y
  enfriamiento son sin equipo y alimentan los bloques fijos de cada sesión.
- Las pautas generales de volumen se basan en guías de la OMS/ACSM.
- Sin imágenes ni videos copiados de terceros en el MVP.
- Idealmente, revisión previa al lanzamiento por un profesional (fisioterapeuta o
  licenciado en deporte).

## 5. Stack

Usar la **última versión estable** de cada pieza y verificarla al instalar
(React, React Router y Drizzle no manejan versiones LTS).

| Pieza | Decisión |
|---|---|
| UI | React 19.2+ |
| Lenguaje | TypeScript |
| Enrutamiento | React Router v8 en modo framework (Vite 8). Importar desde `react-router`, no `react-router-dom` |
| Runtime / paquetes | Bun instala y ejecuta scripts; Node 22.22+ ejecuta React Router y el servidor (Docker y CI) |
| Base de datos | PostgreSQL 18 |
| ORM | Drizzle ORM 0.45 + drizzle-kit 0.31 (la 1.0 aún está en RC) |
| Autenticación | **Better Auth** (con adaptador de Drizzle) |
| UI kit | Tailwind + shadcn/ui |
| Iconos | HugeIcons (paquete gratuito) |
| Validación | Zod |
| Pruebas | Vitest |
| Contenedores | Docker multi-stage + docker-compose con Postgres para desarrollo |

Se aceptan propuestas de mejora, justificadas.

## 6. Arquitectura

- **Screaming Architecture por features:** `auth`, `onboarding`, `bmi`, `plans`,
  `exercises`, `sessions`. Cada feature con `domain/` (lógica pura en TS), `data/`
  (Drizzle) y `ui/`.
- El motor de planes es lógica pura y testeable, sin dependencias de UI ni de base de datos.
- No sobrearquitecturar: nada de DDD ni hexagonal completo.
- Los textos de la interfaz viven en un archivo centralizado.

## 7. Documentación

README, `AGENTS.md`, `CONTRIBUTING.md`, `docs/architecture.md` y ADRs cortos
(`docs/adr/`) por cada decisión relevante. Deben permitir que cualquier dev nuevo o
cualquier IA entienda la base, las normas y los lineamientos sin cambiar el paradigma.

## 8. Privacidad

Los datos de salud son sensibles (Ley 1581 de 2012, Colombia): pedir consentimiento,
recolectar solo lo necesario y ofrecer borrado de cuenta inmediato, con confirmación
explícita.

## 9. Flujo de trabajo en GitHub

- Repositorio: `dev-plague/trainer-bot`.
- Todo cambio sigue: **issue → rama → PR → CI verde → merge por dev-plague**.
- Commits convencionales; plantillas de issue y de PR.
- El autor de una PR no puede aprobarla en GitHub: si un agente usa la cuenta de
  dev-plague, el requisito es CI verde + merge manual.
- Si algo contradice este brief, se abre una PR que lo modifique; no se ignora.
