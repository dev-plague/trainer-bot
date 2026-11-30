# Sesión libre enfocada (#96)

Capturas de la sesión libre: elegir 1–3 músculos, confirmar tiempo, ver la vista previa y
ejecutarla con la misma pantalla guiada. Se tomaron con la app en local y un plan de 4 días, a
390 × 844 (móvil) y 1440 × 900 (escritorio). El navegador estaba en modo oscuro.

## Antes y después en el plan

| Momento | Móvil | Escritorio |
| --- | --- | --- |
| Antes | `antes-movil.jpg` | `antes-escritorio.jpg` |
| Después | `despues-movil.jpg` | `despues-escritorio.jpg` |

El cambio visible es el botón **«Entrenar otra cosa hoy»** bajo la tarjeta de próxima sesión.
La próxima sesión sigue siendo el Día 1 · Torso: la sesión libre no altera el plan.

## Flujo

| Paso | Captura |
| --- | --- |
| Plan con una sesión libre en curso | `plan-con-libre-movil.jpg`, `plan-con-libre-escritorio.jpg` |
| Elegir músculos | `formulario-movil.jpg` |
| Confirmar tiempo y ver la sesión | `formulario-movil-tiempo.jpg` |
| Vista previa y aviso de tiempo | `preview-movil.jpg`, `preview-escritorio.jpg` |
| Vista previa: trabajo principal y empezar | `preview-movil-abajo.jpg` |
| Retomar o descartar la sesión en curso | `resumen-libre-movil.jpg` |
| Sesión guiada libre | `sesion-libre-movil.jpg`, `sesion-libre-escritorio.jpg` |

## Qué cambia

- El plan muestra «Entrenar otra cosa hoy» en cualquier modo. La sesión libre no toca el plan,
  no cambia la próxima sesión y no cuenta como día completado.
- Se eligen de 1 a 3 grupos con chips de texto y `aria-pressed`; el cuarto intento queda
  deshabilitado. Las áreas táctiles miden al menos 44 px.
- El tiempo parte del plan y se puede ajustar. Si se piden 90 min para un solo grupo, la
  sesión sale con los topes y se avisa: «Para glúteos, unos 41 minutos es suficiente».
- La vista previa muestra calentamiento, trabajo principal y enfriamiento, con la prescripción
  del perfil. Los ejercicios principales son de fuerza o isométricos; la movilidad es del tren
  elegido.
- Al empezar se crea una sesión libre con su prescripción congelada. La pantalla guiada es la
  misma: progreso, descanso, «Hecho, siguiente» y aviso de seguridad.
- La sesión libre se puede retomar, abandonar saliendo de la pantalla y descartar con
  confirmación. Al descartarla deja de aparecer como activa y el plan sigue igual.
- Si un grupo elegido se entrenó ayer u hoy, se muestra un aviso suave y no bloqueante.

## Verificación

- `bun run typecheck`, `bun run lint`, `bun run test` (172 pruebas) y `bun run build` en local.
- CI de la PR: typecheck, lint, tests y build en verde.
- Prueba manual: crear una sesión libre, salir a `/plan` y comprobar que la próxima sesión
  sigue siendo la misma; retomarla desde la tarjeta y descartarla.
- Invariante nueva: cada grupo muscular tiene un ejercicio de fuerza o isométrico sin equipo
  para cada nivel. El catálogo pasa de 52 a 64 ejercicios.
- Sin pesos en kg, sin colores fuera de los tokens y sin textos de interfaz dentro de los
  componentes.

Estas capturas son documentación visual, no assets del producto.
