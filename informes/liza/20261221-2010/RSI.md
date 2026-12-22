# Liza | Ciclo de mejora del 21 de diciembre de 2026

> Este informe describe la entrega original de Liza. Para compilar y probar la edición integrada en Arcade, seguí las [instrucciones de la biblioteca](../../../README.md#compilar-y-verificar). El menú portátil ya incluye Liza y los recursos de cámara de la versión web se sirven desde el mismo sitio.

Liza es un duelo medieval en primera persona. La espada sigue tu mano por webcam, un objeto de color, el mouse o un mando. Este ciclo parte de la versión 1 (`Liza_v1.html`, 0,7 MB) y termina en la versión 2 (23,1 MB en línea, 40,8 MB sin conexión).

![A la izquierda, la versión anterior. A la derecha, la nueva.](antes-ahora.jpg)

![Seis planos de la versión nueva, sin interfaz.](capturas.jpg)

Liza ya existía y no tiene veinte conceptos aprobados. Por eso no hay comparación con imágenes de referencia.

## Qué cambió

| Tema | Antes | Ahora |
| --- | --- | --- |
| Cuerpos | Cápsulas con tela pintada | Nueve cuerpos de MakeHuman con 23 huesos, dedos cerrados en la empuñadura y cuatro gestos de cara |
| Ropa y armadura | Volúmenes rígidos | Faldas simuladas, malla, gambesón y corazas que se ajustan a cada torso |
| Lugar | Un prado gris | Siete ambientes con luz HDR: mañana, nublado, niebla, lluvia, nieve, noche y ocaso |
| Público | Muñecos sin brazos | 170 personas que reaccionan por separado |
| Imagen | Render directo | Oclusión, reflejo en charcos, resplandor, exposición automática, profundidad de campo y cuatro perfiles |
| Física | Paso ligado al cuadro | Pasos de hasta 1/120 s y subpasos del cuerpo a 240 Hz |
| Rival | Ataques al azar | Siete personalidades con fintas, combos, cansancio, miedo y memoria |
| Webcam | En el hilo principal | En un hilo aparte, con filtro, predicción y modo zurdo |
| Modos | Torneo | Torneo, maestro de armas, hasta caer y duelo por turnos |
| Extras | Ninguno | Repetición con cuatro cámaras, video, modo foto, récords y ocho logros |
| Sonido | Casi mono | Fuentes ubicadas en el espacio, reverberación, ambiente estéreo y música adaptable |

## Vueltas

| Vuelta | Hipótesis | Resultado | Decisión |
| --- | --- | --- | --- |
| 1 | Los cuerpos reales pesan más que cualquier filtro | Rostro, manos y ropa legibles a un metro | Conservar |
| 2 | La luz HDR da identidad a cada duelo | Siete ambientes distinguibles | Conservar |
| 3 | El arnés mostraba la imagen sin el procesado final | La luz se había ajustado a ciegas. Se rehízo sobre la imagen real | Conservar |
| 4 | Un hilo aparte evita tirones al seguir la mano | Funciona en línea y sin conexión | Conservar |
| 5 | Unir la escena fija reduce el costo | De 609 a 327 dibujos por cuadro en Alto | Conservar |
| 6 | Dos evaluaciones a ciegas ordenan el trabajo | Doce arreglos, detallados abajo | Conservar |
| 7 | Agitar la espada no debería ganar | Contra los dos últimos rivales, de 11 a 2 victorias en 12 | Conservar |
| 8 | Ajustar la coraza al torso elimina la tela que asoma | Sin tela sobre el peto en los dos rivales con coraza | Conservar. En tu luchador todavía asoma al inclinarse |

## Objeciones y arreglos

Las evaluaciones las hicieron tres agentes sin otra información que las imágenes. Los tres identificaron un videojuego en todos los casos. Uno avisó que conocía el encargo, así que su veredicto de origen vale menos. **Ninguna imagen pasó por fotografía.**

| N.º | Defecto señalado | Causa | Arreglo | Estado |
| --- | --- | --- | --- | --- |
| 1 | La nariz atraviesa el yelmo | Casco sin holgura | Yelmo más profundo y centrado | Corregido |
| 2 | El pomo parece suelto de la mano | Empuñadura corta y pomo de bronce | Empuñadura más larga, pomo de acero | Mejoró. No lo repitió la última evaluación |
| 3 | La tela atraviesa el peto | Coraza de medida única | La chapa se mide contra cada gambesón | Corregido en rivales, parcial en tu luchador |
| 4 | Costuras negras y dentadas | La sombra de la costura llegaba a negro | Sombra más clara y relieve suave | Corregido después de la última evaluación |
| 5 | Rotos con forma de camuflaje | Manchas de borde duro | Desgaste gradual | Corregido |
| 6 | Anillas de malla gigantes con muaré | Escala fija | Anillas más chicas y transición con la distancia | Mejoró |
| 7 | Arañazos circulares en el metal | Ruido con curvas de nivel | Se quitaron | Corregido |
| 8 | Triángulos negros en el cielo | Cuervos demasiado cerca | Menos cuervos y más lejos | Corregido |
| 9 | Castillo plateado | Relieve excesivo | Piedra más opaca | Corregido |
| 10 | Huellas como calcomanías en la nieve | Tierra oscura sin transición | Nieve aplastada, menos contraste | Mejoró |
| 11 | Halos en el fondo desenfocado | Pocas muestras | 44 muestras con giro por píxel | Mejoró |
| 12 | Pies que flotan | Sombra de contacto débil | Más oclusión y sombra bajo la suela | Mejoró. Lo repitió la última evaluación |
| 13 | Armas que atraviesan cuerpos en la repetición | Tu luchador se reconstruye y no choca | Sin arreglo en este ciclo | Pendiente, prioridad 1 |
| 14 | Manga de malla abierta en primera persona | La manga termina cerca de la cámara | Sin arreglo suficiente | Pendiente, prioridad 2 |
| 15 | Público repetido, con poses rígidas | Pocas siluetas base | Más variación de tamaño y pliegues | Parcial, prioridad 3 |
| 16 | Cara de Tomé con manchas en la barba | Máscara de pelo de borde duro | Borde suavizado | Parcial |

## Pruebas

| Tipo | Qué se probó | Resultado |
| --- | --- | --- |
| Automática | 252 duelos con seis maneras de jugar, semillas no usadas para ajustar | Sin errores numéricos. Quien no juega pierde 42 de 42 |
| Automática | Física a 30, 60, 120 y 144 cuadros, 32 duelos por frecuencia | Duración y golpes similares. Los resultados no son idénticos golpe por golpe. Se midió antes de los últimos cambios del rival |
| Automática | Menú, ayuda, perfiles, logros, pausa, foto, opciones guardadas, 390 × 844 y 1720 × 720 | Correcto |
| Automática | La repetición contiene el golpe elegido | Tres casos correctos |
| Automática | Biblioteca con 13 juegos, tres estilos y ocho tamaños, y las 13 guías | Correcto, sobre la versión web. No se generó el menú portátil `Jugar.html` |
| Cámara simulada | Objeto de color y mano, en línea y sin conexión | Calibra y sigue. La versión sin conexión no pidió nada a internet |
| Equipo físico | Webcam, placa de video y mando reales | **Sin probar** |
| Visual | Tres evaluaciones a ciegas | Descritas arriba |

### Victorias de los bots con semillas nuevas, de 6

| Rival | Agita | Tres tajos | Mismo tajo | Media espada | Para y responde |
| --- | --- | --- | --- | --- | --- |
| Tomé | 6 | 6 | 6 | 6 | 6 |
| Bruna | 6 | 5 | 6 | 6 | 4 |
| Íñigo | 6 | 6 | 5 | 6 | 1 |
| Fray | 5 | 6 | 6 | 5 | 6 |
| Odón | 6 | 6 | 6 | 6 | 4 |
| Lope | 1 | 0 | 5 | 1 | 6 |
| La Condestable | 1 | 3 | 6 | 6 | 3 |

Agitar la espada ya no alcanza contra los dos últimos. **Repetir el mismo tajo todavía gana demasiado**, aunque recibís más golpes. Es el problema de equilibrio más importante.

## Rendimiento

Mediana de tres pasadas de 1.200 pasos de lógica en este servidor, que no tiene placa de video.

| Versión | Lógica p50 | p95 | p99 | Dibujos | Triángulos |
| --- | --- | --- | --- | --- | --- |
| Anterior | 0,2 ms | 0,8 ms | 2,8 ms | 111 | 98 mil |
| Eco | 0,9 ms | 1,7 ms | 2,8 ms | 240 | 1,11 millones |
| Medio | 0,9 ms | 1,4 ms | 2,6 ms | 242 | 1,37 millones |
| Alto | 0,9 ms | 1,5 ms | 2,4 ms | 327 | 1,76 millones |
| Ultra | 0,9 ms | 1,5 ms | 2,7 ms | 347 | 2,69 millones |

**No hay medición de cuadros por segundo reales.** Sin placa, el dibujo por software dio 2,5 cuadros por segundo en Eco, un número que no describe tu equipo. En el juego, la tecla F muestra cuadros por segundo, p50, p95, p99 y el 1 % más bajo.

En sonido, la diferencia entre canales pasó de 0,004 a 0,022. No hubo recortes en 16 segundos de pelea.

## Experimentos descartados

- Coraza calcada del cuerpo: parecía piel metálica.
- Plumas con planos: se veían como cartón. Ahora son crines.
- Cejas con capas de pelo: ruido a media distancia.
- Módulo de JavaScript para el hilo de la webcam: el navegador lo bloquea al abrir el archivo desde el disco.
- Rival que aprende por el lado de la punta: el mismo tajo contaba dos veces distinto. Se reemplazó por el eje del golpe.
- Parada anticipada: ocurre, pero sola no cambió las victorias.

## Origen de los recursos

| Recurso | Fuente | Licencia |
| --- | --- | --- |
| Cuerpos | MakeHuman | CC0 |
| Cinco cielos, doce texturas y nueve modelos | Poly Haven | CC0 |
| Motor 3D | three.js r170 | MIT |
| Seguimiento de manos y rostro | MediaPipe 1.5.0 | Apache 2.0 |
| Letras | Grenze y Grenze Gotisch | OFL 1.1 |

El sonido se sintetiza en el navegador. En línea, MediaPipe se descarga de jsDelivr y los modelos de Google. La imagen de la cámara no sale del equipo.

## Memoria para la próxima sesión

- Mejor versión: `docs/Liza.html`. Código en `src/liza/`, con `node build.js` y `node build.js --offline`.
- Antes de ajustar luz, verificá que la captura pase por `dibujar()`.
- El orden de prioridades visuales es cuerpos, manos y contacto. El entorno ya funciona.
- **Próxima hipótesis:** si tu luchador de la repetición usa el mismo cuerpo con choques que el rival, los cruces de armas dejan de atravesar cuerpos. Se verifica contando, en diez repeticiones con semilla fija, los cuadros en que una hoja entra más de 3 cm en un torso. El objetivo es bajar ese número al menos 80 %.

## Reproducir

En `src/liza/`, con Node y Python con Playwright:

```sh
npm ci
node build.js
cd qa
python3 met.py ../Liza.html
SEM=9001 python3 bots.py
python3 ui.py
python3 repe.py
```

`ui.py` y `cam.py` usan rutas absolutas del servidor donde se hicieron. La versión sin conexión necesita `hand.task` y `face.tflite` en la carpeta que indique `MODELOS`. Las secuencias se dibujaron cuadro por cuadro y no muestran el rendimiento.
