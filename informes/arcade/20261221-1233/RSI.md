# Arcade en casa · RSI 01

**21 de diciembre de 2026** · [Abrir la biblioteca](https://gatdeguin.github.io/Juegos/) · [Descargar para jugar sin conexión](https://github.com/GatDeguin/Juegos/releases/download/arcade-rsi-1/Juegos-Arcade-Offline.zip)

## Alcance

Se publicó primero el estado local en [9aac699](https://github.com/GatDeguin/Juegos/commit/9aac6990f877d71247710f80d763a4a7b2a6e937). La línea de base para esta sesión incluye la revisión local de RASANTE, las fuentes y el selector. Las propuestas gráficas originales se conservaron aparte. Las imágenes de la guía provienen del juego funcionando en Chrome.

En la biblioteca elegí una portada y tocá **?** o **Y** del mando para ver el primer desafío, la captura y los controles. En el ZIP extraé la carpeta entera y abrí **Jugar.html**. Empezá con teclado si tu navegador restringe la cámara en archivos locales. Los gestos se ensayan en el aire con movimientos cortos y sin implementos.

## Qué probar

| Juego | Cambio en la partida | Durante el primer minuto |
|---|---|---|
| [Pulso Boxing](https://gatdeguin.github.io/Juegos/Pulso.html) | Los guantes despiden gotas en la dirección del golpe. El bloqueo suena más corto y agudo que un impacto limpio. | Esquivá el primer recto y respondé cuando baje la guardia. |
| [Vector Zero](https://gatdeguin.github.io/Juegos/VectorZero-Webcam.html) | La carga anticipa el peligro con arcos de luz y un sonido ascendente. El cartel del aliado se separa de la radio. | Interceptá dos drones rojos sin tocar al robot de rescate. |
| [Vuelo Salvaje](https://gatdeguin.github.io/Juegos/Vuelo-Salvaje-Webcam.html) | La sombra acompaña a las aves sobre el agua. La recompensa se aparta de la mira y el contador muestra los aciertos. | Seguí un ave hasta que el aro se vuelva dorado y sacá la foto. |
| [Tenis POV](https://gatdeguin.github.io/Juegos/Tenis.html) | La cámara acompaña el lanzamiento sin perder la cancha. Un marco delimita la zona de golpe incluso si cuesta distinguir el verde. | Probá un saque al centro y otro abierto. Mirá dónde pica cada uno. |
| [Tiro Libre](https://gatdeguin.github.io/Juegos/tiro-libre.html) | La red toma más contraste, los defensores dejan huecos más legibles y las sombras sitúan los botines sobre el césped. | Buscá el hueco junto a la barrera y cambiá de palo al repetir. |
| [Golf Serrano](https://gatdeguin.github.io/Juegos/Golf.html) | La pelota gana tamaño visual a distancia, hay menos bruma en el campo inicial y la ropa recibe luz de relleno. | Elegí el palo según el viento y hacé que el primer pique caiga en la calle. |
| [Feria Nocturna](https://gatdeguin.github.io/Juegos/Feria_Nocturna.html) | Los patitos se separan de la luna y entre sí. El rifle baja, el corcho vuela en arco y el impacto depende del contacto. | Probá Patitos y Rifle. Los patitos de goma valen 25 puntos. |
| [Esgrima](https://gatdeguin.github.io/Juegos/esgrima.html) | Los colores del tanteador coinciden con el marcador de pista. La hoja se distingue mejor y el aviso deja la máscara libre. | Esperá la apertura y tocá el torso del rival con la punta del florete. |
| [Desnivel](https://gatdeguin.github.io/Juegos/Desnivel.html) | Los tablones tienen veta propia, los nudillos se articulan visualmente y los mandos de la horquilla se ven más redondos. | Alineá la rueda antes de la primera escalera y soltá el freno al salir. |
| [FILO](https://gatdeguin.github.io/Juegos/FILO.html) | La nube del canto tiene tres capas, la huella rompe su borde y las rocas y banderas se leen desde más lejos. | Enlazá dos curvas en Escuela. Al terminar, buscá Mejor curva en la repetición. |
| [BRAVA](https://gatdeguin.github.io/Juegos/Brava.html) | Hay sombra bajo las plantas, menos picos en el labio de la ola y una referencia explícita a la serie en curso. | Entrá al tubo, sostené el roce y buscá un aéreo con recepción limpia. |
| [RASANTE](https://gatdeguin.github.io/Juegos/Rasante.html) | En seguimiento entra más del traje. Se mantienen el horizonte y el modelo de vuelo local. Mejoran la trama de las alas y el relieve de la roca. | Probá el Ojo de Hielo. Encadená metros a menos de dos metros del suelo. |

## Qué se revisó

- **Biblioteca.** Doce rutas y doce diálogos de ayuda en web local y archivo sin red. Tres estilos, navegación, cierre, entradas de teclado, pantalla táctil y mando simulado. Se detectó que la imagen de ayuda quedaba vacía hasta abrir el diálogo. La carga inicial ahora deja la primera guía lista para leer.
- **Pulso, Vector y Vuelo.** Inicio de historia, sonido, pausa, controles y reinicio. Se contrastó el instante de contacto, la advertencia de aliado y la lectura de puntuación. El banco de Web Audio diferencia bloqueo, golpe limpio, carga y disparo. Pico de 0,485 en la mezcla de prueba y cero muestras saturadas. La salida silenciada fue cero.
- **Tenis, Tiro Libre y golf.** Se verificaron 484 poses de agarre zurdo y diestro, saque, dobles, práctica, versus, técnica de remate, varios cielos HDR, práctica, pausa y foto, reproducción cuadro a cuadro, 96 recorridos de swing y putt, orientación del palo, partida local por turnos y guardado. El mezclador de estadio mantuvo separación lateral y silencio al apagarlo.
- **Feria y esgrima.** Ocho puestos, corcho, estocada, configuración, cambio de mano y recuperación de la punta tras oclusión simulada. La segunda lectura del toque motivó bajar el mensaje del árbitro.
- **Desnivel y BRAVA.** Escalera, tejados, salto a los 750 m con dos cámaras para el mismo estado, llegada, repetición y pantalla angosta. En surf se comprobó la trayectoria física de la tabla con las dos vistas y se usó una secuencia de reserva para revisar la mano y los apoyos.
- **FILO y RASANTE.** Pruebas de recorrido, navegación, repetición, permiso y pérdida de postura. FILO pasó en web y sin conexión con fuentes de imagen simuladas de pie y sentado. La mezcla de muestra de seis segundos tuvo pico 0,419 y silencio efectivo al mutear. RASANTE procesó un flujo local de imágenes generadas con MediaPipe, se recuperó tras la pérdida y cerró el flujo al pasar a teclado. Se verificaron 18 encuadres de vuelo y la exportación del clip.
- **Dispositivos.** Se usaron Chrome, entradas programadas y simulación en el equipo de desarrollo. Se escucharon las mezclas obtenidas de los motores de audio. No se utilizó la cámara física de la persona, un mando físico, un teléfono real ni una cadena de audio calibrada. No se recorrieron todas las combinaciones de dispositivo, etapa, clima, equipo o perfil gráfico.

## Criterio visual y referencias

Se cotejaron 60 escenas de concepto, 20 de FILO, 20 de Desnivel, 8 de BRAVA y 12 de RASANTE. Se conservaron intactos los archivos originales. Los demás títulos se cotejan con su versión anterior. Para FILO se reutilizó la serie web del ciclo previo del mismo distribuible inicial. Los instantes de calibración y los menús no siempre coinciden. Para comparar las maniobras se usaron partidas automatizadas, tramos de simulación y estados reproducidos por el propio renderizador. Las vistas de BRAVA sin interfaz corresponden a fotogramas de la simulación. En ninguna de esas tomas se sustituyó el escenario 3D por el arte de referencia.

La lectura externa se orientó por la [escala del estadio de tenis](https://ausopen.com/articles/news/concert-tennis-mode-transformation-rod-laver-arena), el [remate de tiro libre en competición](https://www.fifa.com/en/articles/david-luiz-goal-brazil-colombia-2014) y las [disciplinas de esgrima](https://www.olympics.com/ioc/news/differences-disciplines-fencing-foil-epee-sabre). Para pendientes y planos de seguimiento se consultaron la [vista de casco sobre nieve](https://www.redbull.com/ie-en/videos/the-white-room-travis-rice-gopro-pov), el [vuelo en traje de alas](https://www.redbull.com/us-en/mont-blanc-world-first-wingsuit-flight) y la [presentación de Riders Republic](https://www.ubisoft.com/en-us/company/about-us/our-brands/riders-republic). Se usaron como referencias visuales. No se incorporó material de esas páginas.

Tres evaluadores a ciegas marcaron señales de videojuego en las 12 tomas iniciales y las 12 de la segunda ronda. En la auditoría hay 30 ajustes aplicados, 11 observaciones con tratamiento parcial y 19 pendientes. Entre las limitaciones de mayor impacto están las manos en primer plano, el volumen de los espectadores, las tangencias de señalización, la respuesta de ropa y las transiciones de agua, nieve y niebla. La clasificación no equivale a una aprobación fotográfica.

## Decisiones y descartes

- Se descartó inclinar sólo la cámara externa de RASANTE. Un punto lejano se desplazaba al alternar la vista. Se preservó la separación adicional entre cámara y piloto y se restauró el eje común. El desplazamiento normalizado final fue 0,000417, con límite 0,004 en los dos distribuibles.
- El primer intento de comparar las olas de BRAVA capturaba la portada sobre el lienzo. Se reemplazó esa serie por el contenido de WebGL inmediatamente después del paso de simulación. La cámara del juego y el modelo de movimiento se mantienen.
- En Tiro Libre se descartó sustituir las cinco muestras físicas del desenfoque por materiales básicos de 36 × 24 segmentos. Las pausas máximas fueron de 17,4, 3,18 y 3,40 s. Al esperar 9,1 s antes de cargar el disparo, el pico de 15,95 s llegó antes de la primera pulsación. El cielo ya estaba listo. Esto descartó al golpe como causa necesaria.

- La prueba siguiente preservó el número de luces que proyectan sombras al bajar de perfil de manera automática. Se achicaron los mapas secundarios durante la jugada. Esto reduce la recompilación por cambio de luces sin tocar el material principal de la pelota. Se mantuvo el cambio completo al elegir calidad manualmente. Se volvieron a ensayar los modos de partido y las descargas. Siguen existiendo picos y tiempos de carga importantes.
- El video del saque dejó ver un recorte del cuello cuando la pelota se perdía. Se descartó la posición atrasada permanente. La corrección acompaña el lanzamiento y vuelve a la posición de los ojos antes de bajar el brazo. En el paquete están doce momentos separados por 120 ms para comprobar la recuperación.
- Pasaron los controles complementarios de red de tenis a 30, 60, 90 y 144 Hz, golpe y pinza, lógica del arquero y salidas, lectura de jugadas, agarre aéreo de BRAVA, saltos y gestos de Desnivel, despliegue y fantasma de RASANTE, retorno tras pausa y tribunas en las seis pistas de FILO. Esas pruebas no cubren la matriz completa a 30, 60 y 120 Hz de todos los motores.

## Medidas en la máquina de prueba

En Chrome 159, Windows y una RTX 3060 Ti a 1280 × 720, once juegos dieron medianas de 59,80 a 60,00 FPS en la apertura. Tiro Libre pasó de 44,20 a 50,25 FPS, con una reducción del peor intervalo de 16.834,2 a 483,4 ms. Todavía hay picos visibles. Se midió el tiempo entre callbacks de animación durante tres recorridos de al menos 20 segundos por versión. El entorno de prueba tuvo carga variable, por lo que algunas tandas se repitieron. El resultado no predice el rendimiento de otras máquinas, etapas ni combinaciones de cámara y calidad.

## Verificación reproducible

Desde la raíz de la biblioteca, con las dependencias de desarrollo instaladas y Chrome disponible, ejecutá los comandos por separado.

```
node tools/build.mjs
node tools/test-menu.mjs
node tools/test-guias.mjs
node tools/test.mjs
node tools/test-impactos.mjs qa/sonido
node tools/test-impactos.mjs qa/sonido/silencio src/audio.js mute
node tools/estudio.mjs qa/muestra clips te,tl,fi .
node tools/estudio.mjs qa/muestra bench te,tl,fi .
python tools/paquete-arcade.py --archivo Juegos-prueba.zip
```

Para privilegiar la estabilidad de los tiempos, cerrá los otros juegos antes de medir. En la próxima iteración conviene revisar el 1 % de cuadros más lentos con cámara física y perfiles de bajo consumo. La auditoría de imágenes, las comparaciones con material de referencia y los datos crudos de control se conservan en la carpeta de trabajo de la sesión. Las cuatro comparaciones de video y la edición sin conexión se ofrecen en la [entrega de la biblioteca](https://github.com/GatDeguin/Juegos/releases/tag/arcade-rsi-1).
