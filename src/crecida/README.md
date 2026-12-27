# Riendas

Elegí la portada **23** en [FICHINES](../../docs/index.html#riendas) o abrí [Riendas.html](../../docs/Riendas.html) en Chrome o Edge con aceleración gráfica. La edición portátil `Riendas.html` de la raíz funciona sin red y vuelve a `Jugar.html#riendas`. La edición de `docs` vuelve a `index.html#riendas`. Ambos archivos incluyen los modelos, el motor, las fuentes, los efectos y el seguimiento facial.

## Probar en casa

[Práctica guiada](../../Riendas.html#prueba) · [Comparar imágenes y sonidos](../../qa/crecida/contraste/index.html) · [Resultados y límites](Contraste.md)

La práctica viene marcada al entrar por ese enlace. Abrir la portada o elegir **Probar sonido** no pide la webcam. Pulsá **Jugar con webcam** solo cuando quieras usarla. Completá los cinco gestos volviendo al centro entre ellos. En la práctica, la pausa y el final se muestran los cortes de seguimiento. El tiempo de análisis de la práctica mide el procesamiento de las últimas imágenes, sin incluir el retardo de la cámara ni de la pantalla.

## Jugar desde la montura

Elegí la misión y pulsá **Jugar con webcam**. Permití la cámara, centrá el rostro con luz de frente y quedate un instante en una postura cómoda. Se puede jugar sentado. El procesamiento se hace en el dispositivo. El juego pide video, sin micrófono. El rostro solo se muestra al calibrar y practicar. Marcá **Practicar gestos sin reloj antes de salir** para ensayar. Cuando veas **Centro · Trote**, tocá **Salir al camino**.

Elegí la sensibilidad al calibrar, practicar o pausar. **Alta** responde a gestos más cortos. **Baja** da más margen en el centro. La postura neutra se toma después de sostener el rostro estable. Si no avanza la barra, seguí la indicación de encuadre o luz. Con **C** podés volver a calibrar en el mismo punto.

| Gesto | Respuesta |
| --- | --- |
| Volvé a la postura inicial | Trote y recuperación del aliento. |
| Desplazá la cabeza a izquierda o derecha | El caballo se mueve hacia el lado que elegís. |
| Acercate a la webcam | Galope mientras quede aliento. |
| Alejate un poco | Paso corto para madera mojada o arena suelta. |
| Bajá la cabeza | Pasás debajo de ramas. En la casa, levantá la cabeza y volvé a bajarla hasta completar la barra. |

La vista sigue al caballo en las curvas. Arriba se indica cuánto falta para el obstáculo. Abajo a la derecha, la línea blanca muestra el gesto y el rombo ámbar muestra al caballo. Llevá el rombo a la franja verde. La velocidad real está a la izquierda. Si el caballo se detuvo, acercarte a la cámara no alcanza para reanudar la marcha. Si un obstáculo ocupa tu lado, el caballo frena. Para seguir, guiá la montura al lado libre o agachate ante la rama.

Si faltan medidas confiables se detienen el avance y el reloj. La guía distingue cara fuera de encuadre, imagen oscura, ausencia de cuadros y demora en el análisis. Cuando el rostro vuelve a estar estable, la partida sigue automáticamente. Tras una ausencia prolongada se libera la webcam. Usá **Retomar con webcam** para continuar. Si el dispositivo se desconectó, reconectalo y tocá **Reintentar**. Con **Esc** pausás y podés recalibrar. **M** controla el sonido. Una nueva partida empieza con sonido habilitado. El navegador puede requerir tocar un botón para dar permiso y habilitar el audio.

### Rescate en Misiones

Desde el puesto, seguí los faroles entre árboles, pasá el puente por el centro y buscá al vecino del piloto amarillo en la casa. Con el caballo detenido, bajá la cabeza para ayudarlo a subir. El caballo da la vuelta con el pasajero a la grupa. Volvé por el mismo camino y dejalo en el puesto antes de la crecida. Dos tramos de 384 m y 202 segundos de reloj de juego. El agua sigue subiendo durante el rescate.

### Medicinas en el desierto

Seguí el cañadón hasta la casa de adobe. Son 640 m en 148 segundos hasta la noche. Ahorrá tiempo galopando en tierra firme. Pasá al paso en los dos bancos de arena. Cerca de la casa, bajá la cabeza y esperá a que el vecino reciba el botiquín. La misión termina con la entrega.

## Producción y pruebas

- `node tools/crecida.mjs` genera solo las dos ediciones de Riendas. Con `--web` genera la de `docs`. El compilador general llama a `buildRiendas`. Para actualizar las capturas del selector usá `node tools/crecida-portadas.mjs`. Si cambian las imágenes, revisá la biblioteca portátil antes de regenerarla con la función `localMenu()` de `tools/desnivel.mjs`.
- Los tres scripts de [modelos](modelos/) se ejecutan con Blender 5.3 en segundo plano, desde la raíz del proyecto. Cada uno produce un .blend y un GLB con pivotes para el navegador. El terreno, agua, vegetación, cielo, obstáculos y casa de adobe se generan en Three.js. El proyecto web no usa Unreal en ejecución.
- Los efectos originales se generan con `node tools/crecida-foley.mjs`. El lote de REAPER usa el archivo `qa/crecida/foley/lote.txt`. Se creó un proyecto Wwise local en `qa/crecida/Crecida/Crecida.wproj` y se convirtió `Crecida.wsources` con `convert-external-source`, plataforma Windows y salida `qa/crecida/wem`. Luego `node tools/crecida-pcm.mjs` extrae las muestras de 16 bits. El compilador ya cuenta con los PCM. El roce de arena se genera en Web Audio. Las pisadas usan la fase de la marcha. La animación y el sonido comparten los eventos de apoyo y el tipo de suelo. El viento, la lluvia y el caudal cambian en Web Audio.
- `node tools/test-crecida.mjs --unit` simula el recorrido, los obstáculos, una entrega interrumpida y el tiempo agotado. Sin `--unit`, prueba Chrome y los gestos con un video sintético. Con `--completo` controla una cara de prueba hasta el final de las dos misiones, a velocidad de juego. Con `--aislada` repite las dos misiones sin tomar capturas y registra intervalos de animación, envíos y respuestas. Agregá `--web` para abrir el archivo de docs. Las pruebas usan una imagen de Rasante y MediaPipe sin abrir una cámara real.
- `node tools/test-riendas-llegadas.mjs` sitúa al jugador antes del desenlace de cada misión y verifica encuadre, derrota y restauración de WebGL. `node tools/test-riendas-biblioteca.mjs` comprueba las dos entradas, permisos y regreso. `node tools/test-menu.mjs` recorre el catálogo completo. Los resultados nuevos se guardan en `qa/crecida/contraste/` y los anteriores se conservan en `qa/crecida/revision/` y `qa/crecida/biblioteca/`.
- `node tools/test-riendas-controles.mjs` cubre sensibilidad, tamaño de cara y todas las frenadas. `node tools/test-riendas-rostro.mjs` envía imágenes al detector empaquetado. La segunda prueba toma una imagen preexistente, sin pedir acceso a una cámara.
- `node tools/test-crecida.mjs --prueba` verifica ambas muestras de sonido, los cinco gestos y el regreso a la casa con la cabeza baja después de un corte. `node tools/test-riendas-contraste.mjs` y `node tools/test-riendas-mezcla.mjs` regeneran la versión B del comparador. `node tools/test-riendas-informe.mjs` revisa los enlaces y recursos locales.
- [Pruebas y capturas de las dos misiones](Pruebas.md) · [Registro de arte y prompts](Arte.md) · [Procedencia y licencias](../../docs/licencias/riendas.txt)

El diseño de ambos paisajes es ficticio. Las distancias son las del eje del camino. El agua y el terreno usan aproximaciones visuales, y el plazo de cada misión se eligió para el juego.
