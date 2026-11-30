# Intercambiar días del plan (#93)

Capturas de la pantalla del plan antes y después de intercambiar dos días pendientes en modo
flexible. Se tomaron con la app en local, un plan de 4 días, a 390 × 844 (móvil) y
1440 × 900 (escritorio). El navegador estaba en modo oscuro.

| Momento | Móvil | Escritorio |
| --- | --- | --- |
| Antes (Día 1 · Torso) | `antes-movil.jpg` | `antes-escritorio.jpg` |
| Después (Día 1 · Pierna) | `despues-movil.jpg` | `despues-escritorio.jpg` |

## Flujo del drawer

| Paso | Captura |
| --- | --- |
| Elegir otro día pendiente | `drawer-movil.jpg` |
| Confirmar y ver el aviso | `confirmacion-movil.jpg` |

## Qué cambia

- La cabecera de cada día pendiente muestra «Cambiar de día» solo en modo flexible. En modo
  estricto no aparece y la acción también se rechaza en el servidor.
- El drawer lista los otros días pendientes con su categoría y sus grupos musculares
  principales. Los días completados no aparecen.
- Al elegir un día se pide confirmación. Si el cambio deja dos días consecutivos con
  músculos principales repetidos, se muestra el aviso antes de aplicar y también después,
  junto con la acción «Deshacer». El aviso nombra los dos días que quedan seguidos. Nunca
  bloquea el cambio.
- Al aplicar, la tarjeta de «Tu próxima sesión», las pestañas y el contenido del día se
  actualizan con el nuevo orden. En las capturas, el Día 1 pasa de Torso a Pierna.
- La siguiente sesión sigue siendo el primer día pendiente del orden actual.

## Verificación

- Móvil sin desbordamiento horizontal a 390 px; el drawer ocupa el ancho disponible y las
  áreas táctiles miden al menos 44 px.
- Escritorio a 1440 px: el drawer se centra con un máximo de `max-w-lg` y el plan conserva
  su columna.
- Foco visible con el anillo `ring`; el cambio se anuncia en una región `aria-live`.
- Sin colores fuera de los tokens de `app/app.css`.
- «Deshacer» verificado en la app: restaura el orden anterior y la próxima sesión.

Estas capturas son documentación visual, no assets del producto.
