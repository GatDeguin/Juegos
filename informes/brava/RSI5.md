# BRAVA · La rompiente y el peso del cuerpo

[Jugar en Punta Aguja](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Vuelta anterior](RSI4.md)

Las capturas salen del juego en Chrome. Las dos versiones reciben la misma secuencia de controles simulados. El tubo se ve a los nueve segundos y el aéreo a los 15,38 segundos.

| Referencia | Quinta vuelta |
| --- | --- |
| ![Tubo de referencia](base-tubo-rsi5.jpg) | ![El labio se rompe al caer y el agua refleja al surfista](tubo-rsi5.jpg) |
| ![Roce de referencia en POV](base-pov-rsi5.jpg) | ![La mano roza el agua y el rocío se acumula sobre la lente](pov-rsi5.jpg) |
| ![Aéreo de referencia](base-grab-rsi5.jpg) | ![La mano sujeta el canto durante el vuelo](grab-rsi5.jpg) |

## Qué se corrigió

- La espuma de la cresta viajaba hacia el horizonte. La nube ahora queda atrás al avanzar. El labio se proyecta sobre la tabla y se deshace en gotitas de distintos tamaños antes de tocar el agua.
- La tabla y el cuerpo se sacudían juntos. Una respuesta amortiguada en las rodillas filtra los golpes de la superficie y absorbe los cambios de velocidad en el salto. Los pies siguen la orientación de la tabla.
- En los recorridos normal y difícil, el centro de la palma llegaba a quedar a solo 1,4 mm de la pared. La muñeca ahora gira según la pendiente de la ola. En los 729 pasos con roce de esas dos rutas se mantuvo a más de 5 cm. La guía de las yemas conserva el mismo punto de contacto en ambas cámaras.
- Un reflejo de la tabla y del cuerpo se deforma con las ondas. El traje lleva pliegues, gotas y costuras. La posición del sol determina las sombras. El rocío sobre la lente se desactiva con **Movimiento reducido**.

## Mediciones de esta vuelta

En Chrome a 1280 × 720 con una GeForce RTX 3060 Ti, el percentil 95 de las tres series alternadas de la candidata fue de 16,9, 17,0 y 16,9 ms por cuadro. El resultado varió con la carga del equipo. Durante otra ejecución en paralelo con las pruebas de la colección se registraron 53,1, 33,4 y 16,9 ms. No hay una garantía de 60 fps.

En el perfil de CPU, la mediana de preparación del agua bajó de 9,8 a 2,0 ms al calcular las ondulaciones y normales en la GPU. El juego sigue resolviendo el perfil de la pared y los contactos en la CPU. El máximo cambio de velocidad de la cabeza entre pasos consecutivos bajó más del 50 % en los tres recorridos de movimiento. El comparador verificó 2.701 estados por ruta en las cuatro rutas.

## Cómo repetir el bucle

Con Chrome y las dependencias del repositorio instalados, ejecutá desde la raíz lo siguiente.

```sh
node tools/brava-loop.mjs 2033f30
```

El primer argumento identifica el commit de referencia. Si lo omitís, se usa `HEAD`. El segundo permite nombrar la ronda. Cada ronda se guarda en una carpeta nueva dentro de `qa/brava/`. El comando compila la candidata en esa carpeta y preserva el juego publicado.

1. El comparador reproduce cuatro rutas de 45 segundos y exige que coincidan la trayectoria, los contactos, las recepciones y el puntaje en cada paso de la simulación.
2. Guarda nueve instantes por cámara y versión. Abrí `comparar.html` para elegir una maniobra y deslizar el divisor sobre las dos imágenes. En el tubo fijate en el borde de la ola, la salida y los dedos. En la recepción mirá el apoyo de los pies y la espuma.
3. El programa verifica la estabilidad de la imagen al retroceder en la repetición. Mide las diferencias en los píxeles originales antes de comprimirlos. Conserva una segunda lectura del mismo instante para medir el ruido del render.
4. Alterna las versiones y registra en `serie.json` tres series de 135 cuadros por versión en 1280 × 720, tras 45 cuadros de calentamiento por serie. Si la mediana de los tres percentiles 95 empeora más del 15 %, pide revisar el costo.
5. Ejecuta pruebas de gesto, contacto, postura, estela, agarre y aterrizaje. Revisá también el movimiento a velocidad normal y a media velocidad. Las pruebas detectan regresiones técnicas. El realismo visual sigue requiriendo juicio humano.

Para generar las versiones web y sin conexión después de la revisión, ejecutá lo siguiente.

```sh
node tools/brava.mjs
node tools/test-brava.mjs
node tools/brava-rsi.mjs validacion --portadas
node tools/brava-clip.mjs --ola
```

El último comando requiere FFmpeg y produce un clip de 12 segundos con pose simulada. Las pruebas automáticas usan video sintético y MediaPipe. Queda pendiente una prueba con webcam física. En el plano cercano aún se aprecia la rigidez de los dedos y, desde el aire, la regularidad de la rampa. La siguiente prueba debería comparar la flexión de la mano durante el roce con una toma lateral de referencia.
