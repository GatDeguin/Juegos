# Pulso Boxing · Tiempo de reacción

[Jugar en el navegador](https://gatdeguin.github.io/Juegos/Pulso.html) · [Antes y después en seis tomas y tres videos](https://gatdeguin.github.io/Juegos/pulso/20261221-respuesta/) · [Descargar HTML autónomo](https://github.com/GatDeguin/Juegos/releases/download/pulso-respuesta/Pulso.html) · [Prompt de boxeo](../20261221-esquina/PROMPT.md)

## Resultado

En Chrome con una RTX 3060 Ti, el tiempo mediano de procesamiento de una pose bajó de 47,3 a 14,5 ms. Con las mismas entradas, el motor registró diez contactos más en la bolsa y tres más en el ring. La navegación, el guardado y el cierre de campaña se comprobaron por separado de la precisión de los golpes.

**El criterio fotográfico sigue abierto.** Las pruebas a ciegas identificaron un videojuego aun descartando los indicadores. Los cambios más claros en imagen están en la espalda, el pelo, la ropa, el apoyo en la caída y el contacto de los guantes. Persisten limitaciones en el rostro, la lectura de profundidad y el público.

![Vista lateral con los dos boxeadores](../../../docs/pulso/20261221-respuesta/ahora-0-82.jpg)

## Cómo probarlo en un minuto

1. Entrá en **Entrenamiento → Bolsa pesada → Webcam**. Usá **Boxeo 3D** y quedate un momento en guardia con la cabeza, los dos hombros, los codos y los puños visibles. Volvé a la bolsa y elegí el modo libre. Si se recorta un brazo, retrocedé hasta entrar en cuadro.
2. Probá un jab corto, recogé la mano y repetí con un giro suave del torso. Alterná el centro y el costado del saco. Deberías notar antes el movimiento del guante y distinguir el impacto frontal del roce. Con teclado usá J y K arriba, N y M abajo.
3. En **Sparring** fijá el ataque del rival. Interponé un guante o mové la cabeza fuera de la línea. **¡Atacá!** indica una apertura. El texto superior indica dónde terminó el golpe anterior. En la repetición de una pelea competitiva, H o un toque en el rótulo ocultan los indicadores. Otro toque los repone.

Para un gancho, describí un arco corto con el codo flexionado. Para el ascendente, partí algo más abajo y avanzá al subir. La recuperación vertical a guardia se filtra cuando carece de avance suficiente. Usá movimientos controlados y mantené distancia del equipo.

## Auditoría de principio a fin

Se partió del [Pulso publicado en 06a7e2b](https://github.com/GatDeguin/Juegos/commit/06a7e2b0b6becaf98fe1a1d89b0df056f46d12b0). Los otros juegos conservaron sus versiones. El control de navegación usa la aplicación local, botones reales y la API de pruebas para acelerar los pasos del motor. [Registro de pantallas](recorrido.json) · [Prueba repetible](../../../tools/pulso-rsi/journey.mjs).

| Etapa | Hallazgo y cambio | Evidencia y límites |
|---|---|---|
| Inicio y ajustes | Se revisaron portada, idioma, reglas, controles, accesibilidad y audio. El indicador de cámara ofrece ahora el destino al que lleva. | Se alternó entre español e inglés y se volvió al inicio. El examen de idioma fue parcial. |
| Cámara | Concurrían pose e iris en el camino de los golpes. Se separaron los canales y se evita acumular cuadros viejos. El cierre cancela la captura y libera los recursos. | Permiso denegado, calibración, oclusiones, señal perdida, círculos y cierre automatizados. Sin webcam física. |
| Gimnasio | El escenario debe seguir siendo el gimnasio al entrar, pausar y cerrar. Esc en el resumen vuelve al menú de bolsa. Se quitó una salida ambigua que llevaba a Entrenamiento. Las consignas de objetivo se actualizan también al cambiar de mano. | Se inició práctica libre y se completó Precisión con un golpe de teclado. El reloj esperó el golpe y terminó en 3.600 pasos a 60 Hz. |
| Aprendizaje | El aviso de oportunidad podía leerse como un acierto. Se cambió la instrucción en español e inglés y se distingue el guante o el antebrazo que bloqueó. | Se abrieron tutorial, selección de rival, ataque fijo y contrarreloj. No se completó cada lección con una persona. |
| Pausa y entrenamiento | El historial, los controles y ajustes podían dejar al jugador sin camino de regreso a la pausa. El resumen de sparring tenía otro destino. | Se probó volver con botones y Esc. También se probó cerrar práctica y reiniciar una pelea. |
| Combate | Los 18 rivales están disponibles en Arcade. Se verificó un final por KO, el registro de defensas y los resultados del motor. | La derrota ocurrió sin defenderse y con tiempo de simulación acelerado. Esto no mide dificultad humana. |
| Repetición | La reproducción podía usar el estado de la cámara actual. Se aisló la cinta, se recuperaron efectos y se evitó conceder medallas al mirar. | Se reprodujo hasta el final, se comprobó la firma y se verificó que persistiera al recargar. Se alternó la interfaz con H. |
| Clasificación | Tras jugar Arcade se abría la categoría de campaña vacía. Ahora se abre la última modalidad registrada y se explica una categoría sin registros. | Se verificó que la derrota de Arcade apareciera en Arcade. |
| Historia | Un bloqueo del rival podía sumar la medalla del jugador. Se separaron ambos sucesos. Se puede pausar la escena y omitirla con el botón o S. | Se comprobó la medalla del capítulo 2 y la correspondencia de los 18 rivales. Se forzaron las victorias únicamente para probar la continuidad. |
| Desenlace | El epílogo se presentaba como un capítulo 19 pese a haber 18 rivales. Se ajustaron el título y la salida de escena por la ruta de guardado normal. | Se llegó al epílogo, se volvió a cargar con 18 victorias y se reinició desde cero. |
| Salida y móvil | Se verificó el regreso desde créditos y la pantalla de cierre. | Cuatro vistas a 390 × 844 sin desborde horizontal. Emulación de tamaño, sin iPhone físico. |

### Continuidad narrativa

Se cotejaron los textos de las 19 escenas de [guion](../../../src/guion.txt) con la secuencia de rivales y los elementos de [puesta en escena](../../../src/scene.js). El premio para salvar el gimnasio motiva la entrada al torneo, la colecta explica los arreglos, el contrato precede a la final y la llave vuelve el lunes. Atlas, Volta y Titán cierran los tres circuitos. El aviso de Nael coincide con sus ataques dobles, Dante tiene amagues, Kael repite golpes y Damián puede encadenar cuatro. Se comprobó en el código que la toalla de Inés aparece en la charla del capítulo 10 y al pedir descanso. El recorrido automatizado omite diálogos y no acredita sincronía labial, claridad de cada voz ni comprensión de cada escena.

**Recorrido en imágenes** · [Inicio](portada.jpg) → [Cámara móvil](movil-camara.jpg) → [Precisión completa](precision-completa.jpg) → [Sparring](practica-fija.jpg) → [Derrota de Arcade](resultado.jpg) → [Clasificación](tabla.jpg) → [Epílogo de la campaña simulada](epilogo.jpg).

## Seguimiento e impacto

La rama de pose procesa el cuerpo y el movimiento local al recibir una imagen de video. En equipos con al menos cuatro hilos lógicos se intenta usar GPU en ese canal. Si falla, se intenta la CPU. Manos e iris usan otro trabajador, con imagen de 416 píxeles de ancho y un intervalo mínimo entre envíos de 54 ms. El canal de pose conserva como máximo un instante pendiente y lo descarta si tiene 45 ms o más. Los equipos de menor concurrencia mantienen el camino combinado. La [prueba aislada del trabajador](../../../tools/pulso-rsi/worker.mjs) simuló una GPU ausente, un error al iniciar y otro en plena detección. Verificó que se reintentara el mismo cuadro en CPU, que se liberara una sola vez y que los canales de los otros juegos siguieran usando CPU. Falta reproducir la falla con hardware físico.

La estimación de profundidad acota el retroceso aparente al rotar los hombros cuando falta información de la cadera. Se suma la transferencia reciente del torso y la velocidad previa a la desaceleración del contacto, ponderadas por la incidencia. Los roces aportan menos impulso. La reacción del rival y el daño usan una fuente común. La nueva respuesta se limita a partidas nuevas para conservar las reglas de reproducción de las grabaciones anteriores.

| Tramo | Golpes marcados | Extensión ≥ 54 cm | Bolsa | Ring | Limpios |
|---|---:|---:|---:|---:|---:|
| 8477582 | 11 | 11 | 8 → 10 | 9 → 10 | 3 → 4 |
| 4806559 | 18 | 11 | 7 → 8 | 10 → 11 | 4 → 5 |
| 8472362 | 15 | 14 | 10 → 13 | 14 → 14 | 4 → 4 |
| 8477582 b | 11 | 8 | 7 → 9 | 8 → 8 | 3 → 3 |
| 8477582 c, reserva | 14 | 12 | 8 → 10 | 9 → 10 | 5 → 5 |
| Total | 69 | 56 en ambas | 40 → 50 | 50 → 53 | 19 → 21 |

[Datos previos](scores-base.json) · [Datos finales](scores-entrega.json) · [Seis fuentes de Pexels y método](../../../tools/pulso-rsi/README.md). Se usaron ocho tramos y 2.258 observaciones previamente extraídas. Cinco tienen marcas de golpe. El tramo reservado procede del mismo video de una de las series de ajuste. Las distancias corresponden al avatar. El emparejamiento exige misma mano, hasta cinco fotogramas de separación y un único uso de cada contacto. El umbral de extensión se evalúa en otra ventana de ±4 fotogramas. El ring de este ensayo mantiene al rival en una situación de práctica fija. De los 53 contactos emparejados, 32 chocaron con la defensa.

Ningún contacto entró en las ventanas de reposo marcadas. En los cinco tramos hay siete contactos de bolsa y once de ring fuera de los emparejamientos. No se pueden calificar todos como aciertos. En 9944379, el recorte extremo dejó cero cuadros con ambos brazos válidos sobre 264. En 9944393 apareció un contacto de ring adicional sin marca para comprobarlo. Los casos sin anotación quedan fuera de los 69 golpes. No hay una medición directa de la fuerza real.

## Latencia y rendimiento

En [las tres pasadas de control y las tres de la revisión](latencia.json) se simuló la webcam en Chrome a 640 × 360, 25 Hz y vista de 1120 × 630. Se inyectó el mismo tramo del video 8477582 como flujo de cámara. Se usaron imágenes nuevas cuando estuvieron disponibles y se conservó la pose más reciente. El tiempo medido va desde la solicitud de captura interna hasta el retorno de la estimación al juego. Excluye la exposición del sensor, la cola del dispositivo físico y la presentación en pantalla. El p95 es el valor que comprende el 95 % de las muestras.

| Pasada | Poses antes → después | Mediana en ms | p95 en ms |
|---|---:|---:|---:|
| 1 | 183 → 268 | 45,4 → 15,1 | 77,9 → 30,8 |
| 2 | 178 → 269 | 47,7 → 14,1 | 80,0 → 21,7 |
| 3 | 176 → 270 | 47,3 → 14,5 | 81,0 → 26,8 |

La mediana de las medianas cae un 69 % y la mediana de los p95, aproximadamente un 67 %. El canal rápido usó GPU en las tres ejecuciones nuevas. Las pruebas de frecuencia a 12, 20, 30, 60 y 120 Hz usaron datos simulados. Las de reproducción determinista usaron 30, 60 y 120 Hz con teclado y en 3D. La reproducción de video en tiempo real varía entre intentos y no sustituye el ensayo determinista de los 69 golpes.

Las tres mediciones de latencia se hicieron antes de optimizar el procesamiento de la ropa y quitar el botón sobrante del resumen. El seguimiento y la física se mantuvieron idénticos. El [control de la compilación de entrega](en-vivo.json) repite la prueba de cámara en el ring, en una apertura del rival, en la bolsa y con el archivo local desconectado. [Registro de pruebas de entrega](session-entrega.json) · [SHA-256 de los tres ejecutables](compilacion.json).

La medición de gráficos usa Chrome, ANGLE D3D11, RTX 3060 Ti, resolución de 1280 × 720, vista lateral y una serie de detecciones precalculadas. Se alternaron los dos ejecutables en seis pasadas de al menos 20 segundos reales, con calentamiento previo de 3,6 s por pasada. Estos FPS miden la presentación del juego, sin el costo de inferencia en vivo. El tiempo de CPU se limita a la actualización de ambos boxeadores.

| Versión y pasada | FPS | p50 ms | p95 ms | p99 ms | Máx. ms | 1000/p99 | CPU p50 ms | Cuadros >25 ms |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Previa 1 | 59,35 | 16,7 | 18,9 | 32,1 | 70,8 | 31,2 | 1,3 | 21 |
| Previa 2 | 59,95 | 16,7 | 19,4 | 24,9 | 47,3 | 40,2 | 1,3 | 11 |
| Previa 3 | 53,44 | 16,7 | 20,1 | 31,7 | 942,0 | 31,5 | 1,3 | 19 |
| Entrega 1 | 59,95 | 16,7 | 17,7 | 20,0 | 37,1 | 50,0 | 1,5 | 3 |
| Entrega 2 | 59,86 | 16,6 | 17,9 | 20,5 | 63,4 | 48,8 | 1,5 | 6 |
| Entrega 3 | 59,25 | 16,6 | 19,9 | 26,9 | 99,6 | 37,2 | 1,5 | 13 |

La mediana de los FPS fue de 59,35 y 59,86 respectivamente. Las medianas de p95 fueron 19,4 y 17,9 ms. Para p99 fueron 31,7 y 20,5 ms. La columna 1000/p99 aproxima la tasa en el percentil lento. No es una media del peor 1 %.

En el [primer ensayo](banco.jsonl) el tiempo mediano de CPU de los personajes había pasado de 1,4 a 1,9 ms. El desdoblado de normales de los cordones y el forro dejaba trabajo repetido por cuadro. Se precalcularon los coeficientes de deformación y se limitaron las escrituras a los vértices móviles utilizados. En el [banco de entrega](fluidez.jsonl) la referencia midió 1,3 y la versión publicada 1,5 ms de CPU para esa parte.

Se conservan las seis pasadas, incluida una pausa de 942 ms en la tercera referencia, que sólo completó 662 pasos frente a 711 en las otras. No hay evidencia suficiente para atribuir esa pausa al juego. La entrega aún tuvo picos de 37,1, 63,4 y 99,6 ms, con 22 cuadros mayores a 25 ms en total frente a los 51 de la referencia. La mediana de CPU del personaje bajó de 1,9 a 1,5 ms al optimizar, pero supera en 0,2 ms la de la referencia final. No se demostró estabilidad perfecta ni se midió en un equipo de bajo consumo. Conviene capturar una traza del proceso gráfico y del recolector de memoria durante una sesión larga para aislar los picos.

En la ejecución final con el video frontal entraron tres golpes limpios en combate libre y uno en la prueba que abre la guardia al comienzo. La cantidad de impactos varió entre ejecuciones. En una pasada anterior el oponente llegó a bloquear todos los intentos efectivos. Esto limita la generalización de los resultados del ensayo con rival fijo.

Se escuchó la señal de efectos de la entrega con la fuente de cámara silenciada. La bolsa produce un impacto grave seguido por un golpe de cadena, y en el ring se distinguen el contacto amortiguado y el impacto más intenso. FFmpeg midió picos de −19,1 dB en bolsa y −14,9 dB en combate, sin saturación en esa salida. Se registró el primer bus conectado al destino de Web Audio. La prueba no abarca todos los buses simultáneos ni mide la latencia acústica del dispositivo.

## Dictamen visual

Las [referencias de ring y de indumentaria del ciclo anterior](../20261221-esquina/README.md) se mantuvieron como guía. Las veinte imágenes de FILO pertenecen al snowboard. Para Pulso se comparan imágenes de juego en el navegador. No hay una serie de veinte conceptos de boxeo aprobada. Todas las tomas comparables usan la misma práctica, semilla y movimiento de referencia para separar los cambios de imagen de los del seguimiento. Los tres videos sí aplican el seguimiento de cada versión a la misma secuencia de entrada.

En la primera evaluación a ciegas los dos lectores prefirieron por poco C, la versión con ropa nueva. Señalaron grano en el pelo y rigidez del torso y los ojos. En la segunda, uno prefirió B, la revisión, y el otro G, la referencia. Ambos detectaron la mirada lateral en la toma 57. Después de corregirla, un nuevo evaluador eligió por poco la referencia M por los pliegues y la expresión. Señaló una mejor unión de la espalda con la cintura en R, la revisión. Otro evaluador, con los archivos optimizados, prefirió por poco H, la nueva, por la espalda y el pelo. Señaló que la estrella y los puntos obtenidos con un golpe anterior se pueden atribuir al bloqueo siguiente. **Ningún lector clasificó la escena como fotografía.** Se verificó que la optimización de geometría mantuviera posiciones y normales idénticas en los triángulos utilizados en 200 posturas de prueba.

### Estado de las 19 observaciones anteriores

Los costos son estimaciones relativas de ejecución. Las tomas L son laterales y las P corresponden a primera persona. Los números remiten al [comparador](https://gatdeguin.github.io/Juegos/pulso/20261221-respuesta/). Las comprobaciones geométricas se limitan a las posturas ensayadas.

| Nº | Toma, problema y causa | Cambio, comprobación y alcance | Prioridad y costo |
|---|---|---|---|
| 1 | L40, puntera sin relieve por la horma simple | Nueva capellada y suela. Se reconoce el volumen, todavía se percibe abultada. Parcial | Alta · bajo |
| 2 | L82, forma acampanada por la unión de ambas piernas | Se conservaron perneras articuladas y se revisó su caída. Se mantienen separadas en las tomas | Alta · medio |
| 3 | L40, bajo sobre la rodilla por el anclaje | Se mantuvo el anclaje al muslo. Sin penetraciones de piel a través del satén exterior en las 22 piernas examinadas | Alta · bajo |
| 4 | Esquiva, inversión del pliegue al doblar la pierna | Se verificó la separación de anillos en la deformación y las autointersecciones. Control superado | Alta · bajo |
| 5 | Guardia y pasos, la caña recortaba el gemelo | La bota sigue la inclinación de la tibia. Cero cruces de piel y bota en el control | Alta · bajo |
| 6 | L40, el haz atravesaba el hombro | Se conservó la corrección de profundidad previa. Sin corte evidente en las dos vistas laterales | Alta · bajo |
| 7 | L82, elástico sin tensión en la espalda | Cintura remodelada y ajuste lumbar. La silueta mejora en B2 y R2. Falta compresión lateral continua | Media · bajo |
| 8 | L40, pliegues de satén regulares por la malla y el brillo | Se cambió el patrón, la tensión y la rugosidad. Las preferencias visuales estuvieron divididas. Parcial | Media · bajo |
| 9 | L82, salto tonal entre piezas azules | Trama y brillo en coordenadas comunes. Se redujo el escalón de la espalda. Revisar tangentes y oclusión en más ángulos | Media · bajo |
| 10 | L40, holgura en la boca de la bota | Se renovó la caña y se comprobó su ajuste geométrico. Los revisores aún perciben espacio sobrante | Media · bajo |
| 11 | L40, lazado uniforme por simetría y espesor | Se varió la trayectoria y el color. El grosor aún distrae. Parcial | Baja · bajo |
| 12 | P40 y P82, respuesta rígida de la espuma | La forma y el retroceso dependen del impacto en ambas cámaras. En P40 cuesta distinguir la intercepción del golpe al cuerpo. Queda por resolver la lectura del contacto | Alta · medio |
| 13 | P33, pelo de una sola pieza | Mechones reproducibles en el cuero cabelludo. Se redujeron altura y contraste en las sienes. Sigue habiendo punteado | Alta · medio |
| 14 | P33, piel del torso demasiado uniforme | Manchas, poros, sudor, sombra de guante y color local en movimiento. Falta detalle anatómico y óptico en primer plano | Alta · medio |
| 15 | L82, hombros elevados y pliegue de espalda por el esqueleto | Se desplazó la escápula durante la extensión y se corrigió la trayectoria de la columna. Mejoró la espalda. Las piernas aún parecen cortas en relación al torso | Alta · medio |
| 16 | P57, ojos fijos o desviados por acumular giro de cabeza e iris | Se acotó el movimiento con foco en cabeza y pecho, se ligó el párpado y se frenaron las sacadas durante el intercambio. Persiste rigidez expresiva | Media · bajo |
| 17 | P57, caras del público repetidas por instancias | Se ajustaron las variaciones de tribuna. Aún se distinguen grupos repetidos y faltan caras con más detalle | Media · medio |
| 18 | Todas, interfaz dominante | H o toque permite ocultar y restaurar los indicadores durante la reproducción. Verificado con teclado. Los carteles del estadio y la interfaz en vivo se conservan | Baja · bajo |
| 19 | Caída y esquiva, normales opuestas al doblar superficies | Separación de normales en aristas cerradas y apoyo por el punto más bajo de la suela. Pasaron las verificaciones estrictas en botas, forro y lona | Media · medio |

**Hallazgo de contacto.** En la secuencia de referencia se interceptó el recto en el paso 63. La toma 40 corresponde al paso 66, cuando el centro del guante azul ya está a unos 217 mm del guante que lo frenó. El rótulo sigue mostrando el resultado reciente. Hubo un contacto limpio en el paso 123 y otro bloqueo en el 147. En la toma 82 los puntos del golpe limpio ya estaban sumados. En la toma 57 el puño se superpone visualmente con la cara después de fallar. Se amplió el texto de bloqueo y se agregó contexto al comparador. La proyección frontal sigue siendo ambigua. La próxima prueba debe incluir el instante preciso de la intercepción y vistas cruzadas de esa misma postura.

**Control de Blender y deformación.** Se reutilizó el equipo original de Pulso. Se revisaron sus tres secciones en Blender 5.3. El ensayo de caída encontró penetraciones de hasta 278 mm en el jugador y 211 mm en el rival antes de corregir el pivote. Al repetir los 38 instantes por boxeador, ninguno quedó bajo la lona según el control. Las pruebas no cubren toda posible combinación de cuerpo, ángulo y equipo. [Informe numérico](geometria/control-kit.json) · [Escena y exportación](geometria/control-blend.json).

## Memoria del ciclo y experimentos

1. Se fijaron los videos y la versión publicada, y se reprodujo el fallo de salida del historial de pausa.
2. Se descartó un avance constante. Registraba un contacto de reposo en el cuadro 285 de 8472362. Se usó un ajuste dependiente de la postura y del giro.
3. Se vinculó el impulso al avance previo al contacto. Se filtró la subida corta al recoger la guardia. Se retuvo la nueva respuesta después de cotejar el tramo reservado.
4. Se probó separar canales de visión sin GPU. La latencia seguía siendo irregular. Se conservó la separación con GPU preferida para la pose y CPU de respaldo.
5. Se revisaron las piezas de Blender, el material y la compresión del guante. Se redujo el brillo del primer ensayo de mechones.
6. Se corrigieron la caída sobre la lona, las normales y los desplazamientos de torso. Se rechazó la primera corrección de aristas porque el control estricto siguió detectando caras conflictivas.
7. Las pruebas de navegación y las lecturas a ciegas motivaron las correcciones de objetivo, historial, clasificación, epílogo, mirada y mensajes de contacto.
8. Se redujo el costo de deformación conservando los triángulos dibujados. Se separaron las mediciones de seguimiento, presentación y respuesta del motor.

## Reproducción técnica

Desde la raíz del repositorio, después de preparar los [videos y dependencias](../../../tools/pulso-rsi/README.md), definí `VIDEO_QA` para una carpeta local. Generá una referencia etiquetada `base` en el commit inicial antes de ejecutar la versión modificada. Usá una etiqueta nueva para cada banco de rendimiento. Los controles geométricos requieren Node 24 y Blender. Podés indicar la ruta con la variable `BLENDER`. Para verificar solo la deformación con la exportación verificada por sus hashes, usá `--cache`.

```powershell
node tools/build.mjs --pulso
node tools/pulso-rsi/cycle.mjs entrega base
node tools/pulso-rsi/journey.mjs
node tools/pulso-rsi/worker.mjs
node tools/pulso-rsi/stills.mjs base entrega
node tools/pulso-rsi/compare.mjs base entrega
node tools/pulso-rsi/bench.mjs 06a7e2b0b6becaf98fe1a1d89b0df056f46d12b0 nueva --profile
node informes/pulso/20261221-respuesta/geometria/revisar-kit.mjs --cache --strict
```

**Próxima hipótesis.** Si la muñeca roja cede siguiendo la normal del primer contacto y la tela y la espuma acompañan el movimiento durante el bloqueo, debería ser más fácil distinguir guante de abdomen. Comprobarlo mostrando secuencias sin rótulos a evaluadores que desconozcan el resultado del motor, contrastar su identificación con las zonas registradas y revisar las colisiones desde ambos ángulos.
