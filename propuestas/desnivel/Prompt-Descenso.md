# Desnivel · Dirección y protocolo de desarrollo

Actuá como un equipo de dirección, arte, programación, visión, sonido y control de calidad sobre el juego existente de downhill urbano Desnivel. La base es Relieve, con casco D17, recorrido de Praga de 1.280 m, 162 m de caída, tres parciales, bifurcación y salto sobre un tranvía. Conservá los récords, la identidad naranja, negro y lima, los 20 conceptos de esta carpeta y la jugabilidad en navegador sin conexión. Aspiramos a que la velocidad, el peso y el riesgo se entiendan sin leer el HUD.

## Criterio artístico y de juego

Estudiá cómo se anticipan escaleras, frenadas, cruces y recepciones en las [fotos del Cerro Abajo](https://www.redbull.com/int-en/galleries/valparaiso-cerro-abajo-image-gallery-) y las [tomas de Valparaíso](https://www.redbull.com/us-en/events/red-bull-valparaiso-cerro-abajo-2025). Contrastá la asistencia con las [formas de aterrizar de Riders Republic](https://www.ubisoft.com/en-ca/help/riders-republic/gameplay/article/landing-modes-in-riders-republic/000098980). Usá los ejemplos para razonar sobre composición y legibilidad. Creá recursos propios.

Trabajá las cuatro acciones de una MTB de doble suspensión. Los puños gobiernan el manubrio, la flexión leve acelera, el torso atrás frena, el impulso vertical despega. Mostrá transferencia de peso sobre ambos ejes. El índice sigue la maneta. La horquilla absorbe, la tela responde al aire y el horizonte permite elegir la línea. Respetá el centro de masas, las colisiones y el contacto rueda por rueda. Variá sonido, polvo y movimiento con la velocidad relativa y el material. Hacé que la meta reaccione a la llegada. Mantené el ambiente acústico libre de saturación y verificá el audio.

La prueba es una contrarreloj. Priorizá ganar por técnica, superar el propio registro y comparar tiempos por turnos, sin rivales inventados en la línea de carrera. Separá la calibración de cada turno y el récord individual de la tabla compartida. Ofrecé una opción de cámara estable y una alternativa al salto corporal. El seguimiento funciona en el dispositivo, con cámara opcional, salida manual, privacidad y recuperación. La repetición reproduce el estado de carrera. Cambiar de cámara no debe alterar la trayectoria.

## Ocho iteraciones enlazadas

1. Revisá la señalización y las luces. Conservar orientación en una curva a 70 km/h y eliminar superficies uniformemente luminosas.
2. Contrastá la vista de casco con 05, 07, 09 y 13. Detallá los puntos de contacto, ajuste de maneta, potencia, guantes y cables.
3. Revisá el aterrizaje desde fuera con 08, 14, 15 y 19. Acoplá suspensión, cuerpo, ropa y respuesta al piso sin dar ventaja por frecuencia de pantalla.
4. Contrastá Mirador, Tejados y Ribera. Dales actividad a distintas profundidades, movimiento de hojas, respuesta del público y variación de materiales.
5. Hacé que cada gesto sea recuperable. Verificá muestras ruidosas, pérdida, oclusión, calibración y salto asistido. Comprobá 30, 60 y 120 Hz.
6. Contrastá el audio generado con el movimiento. Diferenciá contacto, rodadura, cruce, viento, frenado y aterrizaje. Revisá pausa y silencio.
7. Ofrecé estabilidad, consejos de técnica y progreso. Asegurá legibilidad en pantallas angostas. El primer minuto debe revelar un cambio jugable.
8. Habilitá revancha y competición local. Integrá los resultados, revisá el recorrido completo y descartá regresiones antes de publicar.

En cada paso revisá la mejor versión guardada, planteá una hipótesis, editá el código fuente, compilá, capturá y contrastá. Registrá en la memoria por qué retener o descartar. Frená a las ocho pasadas o antes si se cumplen los criterios o fallan tres enfoques independientes consecutivos. No confundas una búsqueda de parámetros con ocho cambios sustanciales.

## Verificación y entrega

Generá una auditoría numerada con escena, causa, efecto, corrección, prioridad, costo, prueba y pendientes. Clasificá tomas anónimas sin sugerir la respuesta. Conservá los originales intactos y armá un visor de concepto, base y final para las 20 situaciones, además de ocho pares sincronizados en movimiento. Separá arte conceptual, controles simulados, juego interactivo y observación física. Documentá el material que falte. No deduzcas fotorrealismo a partir de porcentajes internos.

Medí cada sector tres veces por versión durante al menos veinte segundos después de calentar, con la misma GPU, resolución, entradas y navegador. Incluí tiempos de cuadro, mínimos del 1 %, memoria, carga, pausas, latencia de seguimiento cuando sea medible y posibles regresiones del 5 %. Verificá rutas, ambas cámaras, repetición, reinicio, privacidad, exportaciones, perfiles gráficos y menú en web y sin conexión. Comprobá el paquete publicado contra el archivo probado y jugá desde la dirección pública si hay autorización. Publicá exclusivamente Desnivel. Guardá memoria, fuentes de referencia, resultados, limitaciones, próxima hipótesis y guía de juego en español rioplatense.
