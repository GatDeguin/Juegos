# Desnivel · Del mirador al Moldava

[Jugá en el navegador](https://gatdeguin.github.io/Juegos/Desnivel.html?v=mirador) · [Compará nueve tramos](https://gatdeguin.github.io/Juegos/desnivel/mirador.html) · [Descargá el juego y el video](https://github.com/GatDeguin/Juegos/releases/tag/desnivel-mirador)

La bajada mantiene sus 1.280 metros, el puente izquierdo y la rampa del tranvía. Desde el jardín se ve la cúpula entre los árboles. En el salto, las fachadas de la calle, las torres a media distancia y las colinas del fondo se desplazan a ritmos distintos cuando cambia la cámara.

![Curva del jardín](../../docs/desnivel/mirador/ahora-310t.jpg)

## Qué cambió en las doce vueltas

| Vueltas | Cambios y comprobaciones |
| --- | --- |
| 49 y 50 | Se reajustó la proyección del panorama en función de la altura y se enfrió la luz en la orilla lejana. Se revisó cuánto río se veía en la escalera, el jardín y la recepción. |
| 51 y 52 | Se ubicaron cúpulas de cobre y agujas de pizarra en el mundo 3D. Se modelaron raíces, corteza, troncos y ramas con secciones perpendiculares al eje. |
| 53 y 54 | La primera prueba de copas quedó demasiado verde. Se ajustaron el color de las hojas y la transmisión de luz, y se agregaron arbustos a distintas alturas junto a las barandas. |
| 55 y 56 | Se reemplazaron las cortinas de hojas por guías de hiedra con hojas lobuladas y se corrigió el cruce de una copa con el muro. Las escaleras tienen juntas de piedra y una vista más abierta al valle. |
| 57 | Se montaron las jardineras de Blender y se comprobó que el archivo sin conexión dibujara la misma geometría. |
| 58 y 59 | Se añadieron tejados intermedios, nervaduras de cobre, ramas sobre la pista, polvo de derrape y sombra bajo las ruedas. Se moderó el acercamiento de la cámara tras ver cortes de la rueda trasera. |
| 60 | Se volvió a medir el recorrido y se ajustaron la luz en las calles, la exposición de los tejados y el contraste en las sombras. Se eligió la variante 60b. |

### Jardinera de Malá Strana

![Modelo de Blender](jardinera.png)

El [modelo editable](../../arte/desnivel/jardinera.blend) reúne dos secciones de 2.140 y 5.080 triángulos. Las ménsulas sostienen la repisa de piedra y las raíces penetran 9 mm en la tierra. El control de montaje detectó cero objetos flotantes, uniones abiertas o piezas fuera de su envolvente. Se revisaron cinco vistas. El navegador reutiliza una malla de 257.984 bytes. [Medidas](../../arte/desnivel/parts.json) · [Exportador](../../tools/desnivel-exportar.py) · [Proceso de construcción](../../src/desnivel/Arte.md)

### Comparación con los conceptos aprobados

La base de la comparación es la versión local 48d. Se usaron las mismas entradas automatizadas y 14 vistas de referencia en las dos versiones. Las medidas comparan fotogramas reducidos a 360 × 202, con las mismas zonas de interfaz excluidas. La primera mide la distancia entre histogramas acumulados RGB. La segunda compara los promedios por región en una grilla de 8 × 6. En ambas, un valor menor indica más cercanía en esa característica.

| Toma | Color antes | Color ahora | Zonas antes | Zonas ahora |
| --- | ---: | ---: | ---: | ---: |
| Media de 14 vistas | 9,61 | 8,29 | 28,44 | 27,73 |
| Tercio superior de la imagen | — | — | 35,06 | 34,17 |
| Tejados | 14,38 | 7,57 | 30,02 | 24,19 |
| Salto POV | 7,38 | 6,92 | 27,31 | 26,62 |
| Salto en tercera persona | 10,86 | 5,30 | 21,84 | 21,09 |
| Recepción | 7,99 | 7,36 | 34,98 | 27,96 |
| Escalera | 9,58 | 9,93 | 22,72 | 24,93 |
| Pasaje | 5,74 | 6,54 | 14,66 | 15,61 |

Los dos indicadores empeoraron en la escalera y el pasaje. En dos rondas de revisión a ciegas, dos evaluadores de IA por ronda distinguieron las capturas del juego y las ilustraciones. La mayor distancia visual sigue en las sombras del follaje, el tamaño de los edificios y el contacto de la bici con los adoquines. El paisaje lejano conserva una imagen panorámica. No se realizó un estudio con personas.

### Pruebas

Los 8.450 pasos de entrada y los 37 estados de captura coincidieron exactamente con la base. Se probaron gestos mediante video simulado, la física de las dos rutas, el audio, el modo de práctica, la repetición, la pantalla táctil y la recuperación ante desconexión de cámara. La prueba de la webcam física queda pendiente. El clip del salto dura 10,57 segundos, sin sonido, con control simulado y repetición lateral.

Para reproducir el comparador público desde el repositorio se usa `node tools/test-desnivel-mirador.mjs`. Para una nueva medición artística se necesitan las capturas originales locales en `propuestas/desnivel/capturas`. Las imágenes de referencia se conservan fuera de la distribución. Elegí un nombre de ciclo nuevo y usá `node tools/desnivel-fidelidad.mjs base` antes de modificar el juego.

```powershell
$env:DESNIVEL_CICLO = 'siguiente'
node tools/desnivel-fidelidad.mjs base
# Tras cambiar la escena
node tools/desnivel-fidelidad.mjs escena
node tools/desnivel-ajustar.mjs escena luz 12
node tools/desnivel-fidelidad.mjs final --completo
```

El ajuste automático se limita a la exposición. Evalúa 21 valores por tramo, comprueba las imágenes resultantes en el navegador y restaura el perfil anterior si la mejora no supera el margen. El modelado, el encuadre y la selección final requieren revisión visual.
