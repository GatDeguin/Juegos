# Pulso · Bucle de evaluación con cámara frontal

El bucle compila el juego real y compara hipótesis de seguimiento y transferencia contra una versión de referencia. El desarrollador elige la hipótesis y modifica la implementación. Los controles automáticos pueden rechazar una versión. Una mejora numérica todavía necesita revisión de vídeo, audio y fluidez antes de publicarse.

## Preparación

Desde la raíz, instalá las dependencias del proyecto y usá Chrome y FFmpeg. Podés indicar el ejecutable con `FFMPEG` y cambiar el directorio de pruebas con `VIDEO_QA`. La carpeta por defecto es `qa/pulso-rsi`, excluida de Git. Guardá ahí los MP4 HD de Pexels con el número como nombre y la extensión `.mp4`.

| Material | Tamaño | FPS | Uso |
| --- | --- | --- | --- |
| [8477582 · Yaroslav Shuraev](https://www.pexels.com/video/woman-practice-punching-in-front-of-camera-8477582/) | 720 × 1280 | 25 | Tres cortes de la misma sesión, uno reservado |
| [4806559 · Ketut Subiyanto](https://www.pexels.com/video/a-man-showing-his-rapid-punches-4806559/) | 1280 × 720 | 25 | Combinaciones rápidas con vendas, codos recortados |
| [8472362 · Yaroslav Shuraev](https://www.pexels.com/video/a-female-boxer-shadowboxing-8472362/) | 1280 × 720 | 25 | Encuadre cerrado |
| [9944379 · KoolShooters](https://www.pexels.com/video/a-woman-shadowboxing-while-wearing-boxing-gloves-9944379/) | 1280 × 720 | 24 | Guantes muy próximos, pérdida de encuadre |
| [9944393 · KoolShooters](https://www.pexels.com/video/a-woman-shadowboxing-9944393/) | 1280 × 720 | 24 | Cámara en movimiento |
| [8402115 · RDNE Stock project](https://www.pexels.com/video/a-man-doing-shadow-boxing-8402115/) | 720 × 1280 | 30 | Plano general exterior, diagonales |

## Ejecución

```sh
node tools/pulso-rsi/cycle.mjs inicio
# Aplicar una hipótesis en el código del juego
node tools/pulso-rsi/cycle.mjs variante01 inicio
```

Para la primera referencia se requieren los seis videos o las ocho series de puntos ya extraídas y el MP4 8477582. Las pruebas de cámara simulan getUserMedia localmente, sin micrófono. La captura del navegador parte en guardia a los 1,15 s de la toma principal. No publiques ni el material de entrada ni las capturas que contienen la previsualización de la cámara.

- `extract.mjs` decodifica con la relación de aspecto original en 640 × 360. Cada segmento inicia un worker local con el modelo del juego. Para regenerar solo uno, usá por ejemplo `node tools/pulso-rsi/extract.mjs 8477582`. Si cambian el detector, sus modelos o la cámara, regenerá los datos y repetí la referencia.
- `run.mjs nombre referencia` corre la parte determinista, con marcas de tiempo propias del clip y un reloj de física de 60 Hz. Informa por separado alcance, contactos, tiempo en que se vieron ambos brazos y contactos en intervalos de control. Verifica anatomía en cada cuadro y rechaza regresiones por toma, aunque el total mejore. Los contactos que caen fuera de las ventanas requieren revisión individual. No todos los movimientos de los videos están anotados.
- `live.mjs bag`, `live.mjs ring` y `live.mjs open` recorren la interfaz con cámara virtual y reproducción en tiempo real. El rival puede bloquear en el ring. La prueba con apertura exige al menos un impacto limpio. Con `OFFLINE=1` se abre el HTML autónomo con la red del navegador cortada.
- `cycle.mjs` encadena los pasos anteriores, pruebas de controles, ring y gimnasio. Comprueba que los ejecutables no cambiaron durante el proceso. Deja resultados por sesión y un historial en `cycles.jsonl`. Elegí un nombre distinto por corrida. Los empates mantienen la referencia.
- Antes de elegir la próxima referencia, inspeccioná los cuadros del golpe y la recuperación, revisá el rendimiento con tres pasadas intercaladas de 20 segundos y pedí una evaluación visual independiente. No uses el tramo reservado para ajustar parámetros. Si un error allí guía cambios, reservá otra secuencia.
- Repetí con la mejor versión verificada hasta alcanzar criterios observables, agotar ocho iteraciones o descartar tres hipótesis sustancialmente distintas consecutivas. La herramienta no publica ni decide por sí sola si una escena parece una foto.

## Comparación visual, sonido y rendimiento

Cada ciclo guarda su HTML de juego para poder inspeccionar la versión exacta contra la que se generaron los movimientos. Con dos etiquetas ya medidas y FFmpeg disponible, ejecutá `node tools/pulso-rsi/compare.mjs inicio variante01`. El subdirectorio de la comparación incluye tres videos del juego y sus fotogramas representativos. Son 76 pasos de simulación a 60 Hz, presentados a 30 FPS para inspeccionar el golpe. El MP4 de entrada permanece fuera de los videos de comparación.

Si definís `QA_AUDIO=1` al ejecutar el ciclo, Chrome registra también la salida del bus de audio del juego durante los escenarios de cámara simulada. El video fuente está silenciado. No se solicita micrófono.

Con la versión actual ya compilada, usá `node tools/pulso-rsi/bench.mjs 2033f30293ea249cc64c373a69d425e66fe6c553 banco01` y reemplazá el identificador por el commit a contrastar. Se requiere el historial local de Git. Se alternan seis pasadas, tres por versión. Este ensayo reproduce el movimiento guardado a 25 Hz con pasos de 60 Hz, sin ejecutar inferencia en paralelo. El campo `low` es 1000/p99 en ms. Compará percentiles y máximos, conservá las lecturas completas y revisá cualquier deterioro recurrente mayor al 5 %. Evitá ejecutar otras pruebas gráficas al mismo tiempo.
