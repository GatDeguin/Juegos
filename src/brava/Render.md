# BRAVA · Mar, atmósfera y surfista

Para ver el cielo de tormenta, abrí **Personalizar · 1 a 4 jugadores**, elegí **Mar → Sudestada** y seleccioná **Calidad → Alta**. La tecla **C** alterna entre POV y tercera persona. La opción de movimiento reducido apaga los relámpagos.

## Agua y flotación

- [swell.mjs](swell.mjs) define tres trenes de ondas de Gerstner en metros y segundos. La GPU desplaza los vértices en los tres ejes. Para consultar la altura bajo un punto fijo de la tabla, la CPU invierte el desplazamiento horizontal. La amplitud horizontal cae antes de la pared del tubo.
- [break.mjs](break.mjs) mantiene el perfil de rotura del arrecife. Cuatro puntos de apoyo determinan cabeceo, escora y altura de la tabla. La flotación es una aproximación por muestreo que libera los apoyos durante el aéreo.
- [sea.js](sea.js) mide el determinante jacobiano mediante el cociente de áreas orientadas en la malla irregular. La compresión genera espuma y eleva la rugosidad. [waterfield.mjs](waterfield.mjs) conserva por separado la respuesta local a la presión de los cantos, los impactos de la cresta y las caídas.
- El agua usa normales animadas, ruido multiescala, absorción por canal según la distancia atravesada, dispersión en la cresta y Fresnel. Las cáusticas del traje y del agua son patrones animados.
- [aerosol.js](aerosol.js) calcula en la GPU la trayectoria de 11.700 partículas de espuma y hasta 8.192 gotas instanciadas. Una textura circular guarda 29 perfiles de emisión. La dirección de reproducción y los saltos en la línea de tiempo pueden cambiar sin arrastrar gotas de otra ola.

## Ray tracing en el agua

En **Personalizar**, la casilla **Ray tracing en el agua** está activada de fábrica y recuerda la elección. **Alta** mantiene el efecto durante toda la sesión en superficie. **Auto** lo usa mientras la escala de render sea al menos 0,84. **Eco** y la casilla desactivada usan el espejo tangente de [reflection.js](reflection.js). La escena sumergida tiene su propio material.

- [ray-scene.js](ray-scene.js) construye una jerarquía de cajas envolventes (BVH). En cada muestra actualiza los límites desde las hojas hasta la raíz. Usa 392 triángulos del perfil de rotura, 176 de la tabla y 14 cápsulas ligadas al esqueleto. La textura conserva el orden del árbol y el índice al que saltar si el rayo evita una rama.
- [raytrace.js](raytrace.js) sigue un rebote especular en coordenadas de la escena desde la normal animada del agua. Prueba cajas, triángulos y cápsulas para encontrar la primera intersección, incluso fuera del encuadre. El sombreado del impacto usa el color de la tabla, las franjas, el traje y la espuma. El cielo y los objetos lejanos conservan el entorno panorámico. La transición se completa a 15 m.
- El cálculo se hace en GLSL sobre WebGL 2. La geometría secundaria simplifica el detalle fino y la iluminación sigue siendo híbrida. La repetición reconstruye el árbol para el instante seleccionado, sin depender del cuadro anterior.

## Cielo, costa y luz

- [weather.js](weather.js) crea un campo periódico de densidad 3D con cinco octavas de ruido. Integra diez pasos por rayo y toma dos muestras hacia la luz para estimar la sombra dentro de la nube. La textura angular resultante alimenta el cielo, la transmisión y el reflejo del agua. El cielo procedural conserva el panorama original del faro. Cada descarga de Sudestada genera un canal principal y ramas independientes que se afinan hacia las puntas. El cielo y el reflejo en el agua usan el mismo trazado durante todo el destello.
- [skerries.js](skerries.js) recorta celdas de Voronoi y bisela cada columna de basalto. La fractura se genera al crear el arrecife y permanece fija. Cada mata de pasto se representa con dos planos cruzados, máscara alfa procedural y movimiento de viento en el shader de vértices. Cada islote agrupa el pasto en una llamada de dibujo instanciada.
- [bounce.js](bounce.js) aproxima la iluminación global difusa con una sonda de nueve coeficientes de armónicos esféricos. Integra 192 direcciones de cielo, espuma y agua por estado, y mezcla la luz al entrar en el tubo. La luz directa usa sombras direccionales filtradas con PCF.
- En Alta con HDR, [radiance.js](radiance.js) reconstruye el tramo visible de cada rayo a partir de la profundidad e integra bruma volumétrica con caída por altura. Suma oclusión ambiental en pantalla, haces solares, bloom de altas luces y del relámpago emisivo, y una curva fílmica que aproxima ACES. Eco omite el posprocesado pesado. Los equipos sin soporte de color flotante conservan la ruta SDR.

## Surfista

- [neoprene.js](neoprene.js) genera mapas repetibles de normales y rugosidad para el material PBR. La simulación cuasiestática del panel del torso resuelve las restricciones de longitud y flexión en cuatro pasadas. Las costuras superior e inferior quedan fijas y los pliegues se limitan a 9 mm. Las mangas siguen los brazos.
- [rider.js](rider.js) modula el brillo de borde por Fresnel y aproxima la dispersión subsuperficial de la piel con transmisión dependiente del espesor. Se mantienen la cinemática inversa del cuerpo, el agarre de la tabla y los puntos de contacto de manos y pies en ambas cámaras.

## Verificación local

```powershell
node tools/brava.mjs
node tools/test-brava-render.mjs
node tools/test-brava-hidrodinamica.mjs
node tools/test-brava-avatar.mjs
node tools/test-brava-luz.mjs
node tools/test-brava-raytracing.mjs
node tools/test-brava-caida.mjs
node tools/test-brava.mjs
node tools/brava-loop.mjs 05d288f
```

La última prueba genera una comparación interactiva con la versión anterior en `qa/brava/`. Comprueba recorridos completos, puntuación, repetición después de saltar de cuadro, exposición y tiempos de dibujo. Los archivos de prueba y los videos quedan fuera de la descarga del juego.
