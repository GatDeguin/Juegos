# RASANTE · El salto de La Aguja

21 de diciembre de 2026 · Base [0505842](https://github.com/GatDeguin/Juegos/commit/0505842138b8d6fc156fdb28fde4d4611c168525)

[Jugá en el navegador](https://gatdeguin.github.io/Juegos/Rasante.html) · [Descargá el juego](https://github.com/GatDeguin/Juegos/releases/download/rasante-despegue/Rasante-Offline.html) · [Compará los dos vuelos](https://github.com/GatDeguin/Juegos/releases/download/rasante-despegue/RASANTE-Comparacion.zip)

![Cornisa de La Aguja](chase-1.35.jpg)

## Cómo probar la salida

Elegí **Vuelo completo** y activá el sonido. Mirá las cintas de viento y apretá **C** para ver el vacío desde el casco. Volvé a tercera persona para ver el impulso. Pulsá **Espacio** o tocá la pantalla. Con webcam, después de calibrar, nivelá los hombros y abrí los brazos salvo que uses el modo de hombros. Mantené los pies en el piso.

El piloto flexiona las piernas, adelanta el torso, despega los pies y tensa las alas. Se oye el roce de la salida y el viento gana presión. El reloj empieza al entrar en el tramo competitivo. **Ojo de Hielo** te deja en vuelo para repetir el arco directamente.

Al terminar los 4 km, abrí **Repetición**, arrastrá hasta el extremo izquierdo y elegí **Órbita** para ver el despegue desde el costado. Las flechas avanzan un cuadro. El botón de foto guarda el encuadre actual.

## Antes y después

| Antes | Ahora |
| --- | --- |
| ![Pantalla de inicio anterior](antes.jpg) | ![Pantalla de inicio actual](inicio-chase.jpg) |
| [18 vistas del recorrido anterior](antes-vuelo.jpg) | [18 vistas del recorrido actual](B-overview.jpg) |

[Quince instantes de la salida en el motor del juego](salto.jpg). El [comparador descargable](https://github.com/GatDeguin/Juegos/releases/download/rasante-despegue/RASANTE-Comparacion.zip) reúne las dos pantallas iniciales, los 18 encuadres y tres pares de grabaciones del navegador con sonido. Extraé el ZIP y abrí **comparar.html**. Los videos muestran tercera persona, casco y alternancia de cámaras. El instante de referencia es la pulsación de Espacio, con el margen de captura propio de dos ejecuciones separadas. Las vistas fijas del recorrido reproducen estados de vuelo equivalentes sin interfaz.

## Cambios de esta edición

- El impulso se simula durante 162 pasos a 120 Hz. Los últimos 0,55 s siguen una parábola con aceleración vertical de −9,81 m/s². Posición y velocidad de entrada coinciden con las del vuelo previo. La secuencia queda fuera del récord y de los parciales del fantasma.
- Las piernas usan una solución de dos segmentos. Los pies permanecen apoyados durante la carga y salen escalonados. El tejido central acompaña la separación de las piernas. Al despegar, el traje despliega las alas, la nieve se desprende y el punto de vista acompaña la caída.
- El cañón tiene un perfil más detallado cerca de la salida. Las laderas intermedias se generan por tramos con crestas, cavidades, nieve según pendiente, luz rasante y bruma por distancia. El último plano conserva la textura panorámica original del juego sobre una malla con profundidad variable. El sol y las montañas responden de manera distinta al avance. La montaña distante es una aproximación visual y queda fuera del área jugable.
- En Blender 5.3 se cortaron y biselaron cuatro bloques de granito originales. [Escena editable](granito.blend) y [generador](../../../tools/rasante-granito.py). Las mallas se exportan en milímetros con índices de triángulos y se vuelven a importar para comprobar la topología. Las cuatro variantes suman 456 triángulos en origen. WebGL las instancia y aplica el material, la nieve y la luz. Solo el generador requiere Blender.

## Pruebas y límites

La prueba [del despegue](../../../tools/test-rasante-salto.mjs) verifica la aceleración, la transición, la pausa sin penalización, el cambio de cámara, la entrada táctil, la práctica y el desplazamiento de la repetición por el instante cero. Abre Chrome, usa una grabación corta de prueba y comprueba matrices de cámara y errores de WebGL. El mosaico se genera renderizando la trayectoria del simulador. Las grabaciones del comparador se hicieron en tiempo real.

En las pruebas del ciclo se recorrieron las dos variantes del arco, se reprodujeron 1816 entradas registradas y se completó un vuelo de 4 km por teclado sin choques. También se probaron permisos denegados y la pérdida y recuperación de postura con MediaPipe real y tres imágenes en un flujo de video simulado. No se probó una cámara física, un teléfono real ni una GPU integrada.

Se descartaron las primeras crestas porque tapaban el sol junto al lago. Se cerró la abertura entre las dos laderas y se anclaron las rocas al relieve tras ver bloques suspendidos en la vista de casco. Permanecen visibles algunas aristas en el cañón, la simplificación del traje y el origen panorámico del fondo. La próxima prueba sería comparar la silueta de las paredes y el contacto de las botas contra imágenes de saltos reales desde idénticos ángulos.

Para reconstruir, ejecutá `node tools/rasante.mjs` y después `node tools/test-rasante-salto.mjs`. La geometría de Blender ya está incluida en el repositorio. Para regenerarla usá `blender -b --factory-startup --python-exit-code 1 -P tools/rasante-granito.py -- qa/granito` antes de compilar.

## Rendimiento

Se repitió el comienzo del vuelo tres veces por versión en Chrome 159 con una GeForce RTX 3060 Ti y el perfil automático a 1280 × 720. Se usó el mismo guion de entradas en teclado, sin webcam. Cada toma de 20 segundos se midió después de 2,1 segundos de calentamiento desde Espacio. La secuencia nueva desplaza 1,35 segundos el inicio competitivo respecto de la anterior. Las dos ventanas incluyen la primera aparición del hielo, cerca de los 380 m.

| Medida | Base | Con salto y precarga |
|---|---|---|
| FPS medios por pasada | 59,60 / 59,95 / 60,00 | 60,00 / 60,00 / 60,00 |
| Intervalos p50 / p95 / p99 en ms | 16,7 / 16,8 / 16,8 | 16,7 / 16,8 / 16,8 |
| Cuadro más largo de cada pasada en ms | 150 / 33,4 / 16,9 | 16,9 / 16,9 / 16,9 |
| Cuadros de más de 25 ms | 2 en total | 0 en total |

Al repetir el recorrido con el nuevo paisaje, antes de precargar, se observó un pico de 149,9 ms en la primera pasada. La posición coincidía con la activación de la primera sección de hielo. Se prepararon su textura y las dos variantes del shader del glaciar durante la carga. En estas tres pasadas desapareció el pico. Las cifras son intervalos de presentación observados con requestAnimationFrame. No se mide directamente el coste de GPU ni se extrapolan los resultados al vuelo entero o a otros equipos.

[Datos por pasada](rendimiento.json) · Para repetir, colocá el HTML portátil dentro de una carpeta de prueba y ejecutá `node tools/estudio.mjs CARPETA bench ra`. El 1 % bajo de cada pasada usa el inverso del intervalo medio del 1 % de cuadros más lentos.

La versión web verificada tiene SHA-256 `b84930b5e48d8bef37c0e63afaa77424066fe1c1973931b369df74868575329a`. La versión sin conexión tiene SHA-256 `c1eae93cbbce7e7e3524e415cc812f8b461cdff7a061de414bf7593f7b77af3f`.
