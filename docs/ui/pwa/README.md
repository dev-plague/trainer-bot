# App instalable (sin modo offline)

Capturas de la app con el manifiesto y los íconos de instalación. El cambio es de metadatos:
la interfaz visible no cambia, por eso las capturas muestran el mismo recorrido en móvil y
escritorio, en claro y oscuro.

| Vista | Archivo |
|---|---|
| Móvil, claro | `despues-movil-claro.png` |
| Móvil, oscuro | `despues-movil-oscuro.png` |
| Escritorio, claro | `despues-escritorio-claro.png` |
| Escritorio, oscuro | `despues-escritorio-oscuro.png` |

## Íconos

| Uso | Archivo |
|---|---|
| 192 × 192 | `../../../public/icons/icon-192.png` |
| 512 × 512 | `../../../public/icons/icon-512.png` |
| Maskable 512 × 512 | `../../../public/icons/icon-maskable-512.png` |
| Apple touch icon 180 × 180 | `../../../public/apple-touch-icon.png` |
| Fuente vectorial | `../../../public/icons/app-icon.svg` |

## Verificación

En Chrome 158 (headless, perfil limpio) contra el build de producción:

- `Page.getAppManifest` devuelve el manifiesto sin errores.
- `Page.getInstallabilityErrors` devuelve `[]`.
- El manifiesto se sirve como `application/manifest+json` con `Cache-Control: public,
  max-age=3600`.
- Los íconos se sirven con `Cache-Control: public, max-age=604800`.

No se pudo capturar una instalación real en Android o iOS desde este entorno (no hay
dispositivos ni emuladores conectados). La comprobación de instalabilidad de Chromium es la
que usa DevTools; en iOS la app se añade con «Compartir → Añadir a pantalla de inicio».
