# RASANTE · Cuaderno de vuelo 13

[Vuelo sin conexión](https://github.com/GatDeguin/Juegos/releases/download/rasante-rsi13/Rasante-Offline.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Visor comparativo](https://github.com/GatDeguin/Juegos/releases/download/rasante-rsi13/Rasante-Comparar.zip) · [Montaje de 12 segundos con audio](https://github.com/GatDeguin/Juegos/releases/download/rasante-rsi13/Vuelo.mp4) · [Prompt reutilizable](../../../propuestas/rasante/Prompt-RSI13.md)

## Primer minuto

1. Abrí **Ojo de Hielo**. En **Traje y duelo local** elegí Cóndor, Puma o Zorro. Para jugar en solitario elegí **Usar traje**. El duelo alterna dos pilotos en la misma pantalla.
2. Elegí **Volar con webcam**. Mirá al frente, extendé los brazos y seguí las tres indicaciones de los hombros. En el modo asistido de hombros podés volar con los brazos descansados. Con teclado iniciá con Espacio.
3. Incliná un hombro hacia la derecha para el arco o hacia la izquierda para la salida exterior. Enderezá antes de llegar. Mové la cabeza unos centímetros manteniendo quietos los hombros. El punto de vista debería cambiar sin desviar al piloto. Con teclado usá ← y →. Con C alterná el casco y la cámara de seguimiento.
4. Al salir, volvé al centro. Mantené las alas abiertas al cruzar el espejo. Una pasada continua a menos de dos metros suma distancia. Para picar, acercá ambos brazos al torso o pulsá ↑. Recuperá las alas con anticipación.
5. Al llegar, llevá una mano al hombro y sostenela brevemente. También podés usar Espacio o tocar la indicación. Al cargar la vela desaparece la interfaz. Disfrutá los 8,1 segundos de apertura y planeo. Girá y, después de abrir, acercá ambos brazos para frenar. En teclado usá ↓ o S, en pantalla arrastrá hacia abajo. Soltá para recuperar velocidad. El reloj de carrera ya se detuvo.

En el **Vuelo completo** el salto agrega un tramo de caída, la bifurcación reaparece después del primer kilómetro y el final se abre sobre el lago. La práctica termina antes, junto a la cascada. Con P podés pausar y ajustar el horizonte o cambiar de control. Al terminar podés ver la pasada, rotar la cámara y guardar una foto.


## Qué se comparó

El punto de partida fue la compilación local RSI 12, posterior a la versión publicada del juego. Se preservaron el HTML, las fuentes previas, la tabla de estados y las compilaciones intermedias en la carpeta local qa/rasante/rsi13. El visor está incluido con todas sus películas en el [paquete comparativo](https://github.com/GatDeguin/Juegos/releases/tag/rasante-rsi13). En el repositorio se conservan las [tomas](tomas), los manifiestos y los programas de captura. Los archivos MP4 se distribuyen con la edición descargable.

Hay doce [referencias aprobadas](../../../propuestas/rasante/capturas). Se muestran las doce intactas. Menú y calibración se comparan dentro de la interfaz. Las tomas del vuelo provienen del lienzo real con el mismo estado y cámara, sin indicadores. La toma once prioriza la vela jugable y muestra por separado el resultado. La doce es una vista frontal de repetición. No hay metadatos para asignar una focal física exacta a los conceptos. Los tres pares de cuatro segundos empiezan en 1490, 1815 y 3000 m. Comparten entradas y ritmo, con sonido reservado al montaje.

Para definir el encuadre se consultaron como referencias de proximidad [el paso por una abertura de dos metros de GoPro](https://www.youtube.com/watch?v=-C_jPcUkVrM) y [el vuelo en formación sobre Mont Blanc](https://www.youtube.com/watch?v=KWFnFHrM99w). La ficha de [RUSH](https://store.steampowered.com/app/844040) aportó contexto sobre vuelos de competición. Se consultaron descripciones e imágenes disponibles. No se extrajeron secuencias ni recursos de esos trabajos. Se reutilizaron el equipo modelado por piezas en Blender, materiales del proyecto y sonidos sintetizados. [Procedencia y créditos de materiales](../Materiales.md).

## Ocho iteraciones

| Vuelta | Problema observado | Intervención y comprobación |
|---|---|---|
| 1 | La aguja de las lengas parecía un cono. La ladera repetía una cresta. | Puntas quebradas, bloques y variación de relieve exterior. Se comprobaron los recorridos y 18 cámaras fijas. |
| 2 | El techo del arco estiraba vetas y el espejo deformaba la referencia de altura. | Proyección del hielo por orientación, nieve y reflexión más estable. Se revisaron las superficies de paso y el techo. |
| 3 | Puños simétricos, postura rígida y estelas largas. | Flexión por carga, rotación de muñecas y anticipación del piloto. Comparación de giros y de las dos cámaras. |
| 4 | Las islas parecían flotar y los cables vibraban. | Franja de grava, copas variadas, ondas cruzadas y cobertura suave de las líneas. Revisión bajo la vela. |
| 5 | La pared se oía igual a ambos lados. El roce tenía poca dirección. | Retardos y ganancias por lado, tensión de tela y paso sobre hielo. Al escuchar el montaje se detectó un siseo dominante en el espejo. |
| 6 | La cabeza en reposo movía la cámara y faltaba freno de vela. | Zona neutra por dispersión de la pose, freno simétrico tras inflar, control alternativo con tecla o arrastre. La simulación produjo el mismo estado a 30, 60 y 120 Hz. |
| 7 | Había poca orientación después de completar una pasada. El siseo seguía alto. | Tres objetivos por ruta y persistencia. Se redujo a la mitad la ganancia del siseo de hielo y se ajustó el silbido. |
| 8 | Faltaba alternar jugadores y conservar sus marcas. | Tres colores, duelo local, revancha y perfiles separados. Se completaron dos vuelos seguidos con entrada por teclado. La revisión final motivó ajustar las laderas y volver a proyectar las fisuras del techo. |

La primera corrección final del granito dejó una repisa continua en la pared derecha. Se descartó y se hizo variar la altura de transición con el relieve. Una primera variante del material redeclaraba una variable GLSL. Se retiró antes de las mediciones y se regeneraron las imágenes. La prueba de marcador con salto directo a la meta se sustituyó por dos vuelos completos para verificar el cómputo real de metros.

## Resultados y límites

- [Mediciones detalladas](Rendimiento.md). En Chrome con una RTX 3060 Ti a 1280 × 720 en alta se registraron 10.800 cuadros durante 180,01 segundos por versión. Ambas promediaron 60 FPS. La nueva tuvo un pico de 16,9 ms y hasta 103 MB de memoria JavaScript aproximada. Los datos están limitados por el refresco. No demuestran margen a 120 FPS.
- En la pasada corta con MediaPipe se obtuvieron 29,5 lecturas por segundo. La mediana desde la muestra hasta el cuadro que recibió el resultado fue 35,8 ms y el percentil 95 fue 53,6 ms. Se probaron inferencia local en ambos paquetes, pérdida de señal, permiso denegado, controles de mirada y apertura. Las entradas de cámara fueron imágenes y puntos de prueba. Quedan pendientes la webcam física, el cansancio, las oclusiones de jugadores reales y el rendimiento en teléfonos. El control de brazos utiliza la distancia de las muñecas respecto del torso como aproximación al plegado de codos.
- [Continuidad](temporal.json) en 16 recorridos de 120 cuadros, alta y ligera. [Óptica](optics.json) en 24 puntos reservados de ambas líneas. Pasaron las comprobaciones de exposición, desplazamiento y repetibilidad. Se validaron además las vistas a 390 × 844 y 844 × 390 mediante ventanas de escritorio.
- La ruta completa en teclado terminó en 77,87 s, con 184,44 m de racha, máximo de 227 km/h y ningún choque. Se verificaron cambio de cámara, apertura, giro con la vela, ocultación del HUD, foto PNG y recuperación de marcas. El duelo en práctica por arco y exterior terminó con 183 puntos por lado y empate. Volver desde la repetición no duplicó resultados.
- Al frenar sostenido, la velocidad final fue 6,35 m/s frente a 10 m/s sin freno. En vuelo limpio se alcanza el primer nivel, a los 80 m seguidos por debajo de 2 m el segundo y a los 130 m con un paso a menos de 60 cm el tercero. El duelo suma metros enteros de la mejor racha, resta 30 por reinicio con piso de cero y desempata por tiempo total.
- El clip final se decodificó y escuchó. Tiene dos canales, pico absoluto 0,700 y un descenso audible al abrir. Los cortes comprimen el vuelo en 12 segundos. El planeo durante la partida dura más que en el clip.

## Evaluación y siguiente prueba

La [auditoría](Auditoria.md) registra 60 observaciones. Las revisiones independientes a ciegas fueron de agentes, sin panel humano. En la versión previa predominó la identificación como videojuego. En la candidata, dos revisores clasificaron las mismas siete tomas en orden diferente. Uno identificó seis como videojuego y una como render, el otro cinco y dos respectivamente. Ninguna obtuvo clasificación fotográfica. Ambos señalaron el ritmo del granito y el casco. El ajuste final del relieve y del hielo se comprobó con las mismas cámaras, sin atribuirle una nueva nota ciega.

La siguiente hipótesis es que la repetición aún visible en 310 y 3100 m proviene del perfil de colisión. Sustituir las funciones periódicas de esos sectores por fracturas de tamaño variable, generadas una sola vez para geometría y contacto, debería quitar esa pista. Antes de conservarlo, repetir ambas líneas y las entradas de fantasma, controlar distancia entre superficie y alas, exigir que no aumenten los choques, hacer una nueva revisión ciega y verificar que el p95 no empeore más de 5 %.

## Reproducción

Ejecutá desde la raíz con las dependencias de desarrollo del proyecto y Chrome instalados. Para las mediciones comparativas conservá previamente la compilación original y sus estados en qa/rasante/rsi13. Los programas de comparación requieren esas entradas locales.

```powershell
node tools/rasante.mjs
$env:RASANTE_FRAMES='qa/rasante/rsi13/'
node tools/test-rasante-horizon.mjs --library
node tools/test-rasante-local.mjs
node tools/test-rasante-vuelo.mjs
node tools/test-rasante-control.mjs
node tools/test-rasante-vision.mjs --bitmap
node tools/test-rasante-vision.mjs --web
node tools/test-rasante-temporal.mjs --full
node tools/test-rasante-optics.mjs
node tools/bench-rasante-session.mjs
```
