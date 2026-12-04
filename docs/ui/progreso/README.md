# Tu progreso

Vista simple de las últimas 8 semanas, abierta desde la pantalla del plan. No hay rachas,
medallas ni comparaciones. Las barras son CSS y se alimentan solo de `workout_session`.

| Vista | Archivo |
|---|---|
| Móvil claro | `despues-progreso-movil-claro.png` |
| Móvil oscuro | `despues-progreso-movil-oscuro.png` |
| Escritorio claro | `despues-progreso-escritorio-claro.png` |
| Semanas, móvil claro | `despues-progreso-semanas-movil-claro.png` |

La semana empieza el lunes en la zona horaria de la persona. La sesión completada se asigna
por la fecha local de `completed_at`; las planificadas salen del plan vigente al cierre de la
semana. Las libres van aparte y las descartadas no cuentan.
