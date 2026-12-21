# Arcade en casa · Segunda auditoría

Se revisaron las 19 pendientes y las 11 parciales de la entrega e676be9. De las 30, se cerraron 16 para las escenas y condiciones indicadas. En 14 todavía se percibe una limitación. Las otras 30 observaciones del ciclo anterior quedaron fuera de este recuento.

A significa alto, M medio y B bajo. El costo es la estimación original de la técnica propuesta. El impacto medido del conjunto se informa en Rendimiento.md. La toma por defecto es Acción. Las cifras de dos dígitos remiten a los pares con referencia de cada título.

## Pulso Boxing

La guardia deja más espacio al rival. Las estrellas y la pausa se apartan de la lona y se escalonan los avisos de entrenamiento.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 2 | A | El antebrazo oculta el hombro del oponente y se pierde anticipación | Solape de capas del combate | M | Pendiente | Parcial | La guardia se desplazó con el torso y el origen del golpe. Se ve más hombro en la espera. El impacto azul aún oculta parte del rostro. | Vista y Acción. Repetir con los dos ganchos. |
| 3 | M | Las estrellas se funden con las letras de Pulso | Valores de brillo próximos | B | Pendiente | Corregida | Estrellas sobre una banda propia debajo del cartel, con posición específica en vertical. | Acción y prueba de 390 px. |
| 4 | M | Pausa se superpone al emblema de la lona | Anclaje independiente del escenario | B | Pendiente | Corregida | Pausa en el lateral y por encima de la tarjeta de ataque en vertical. | Revisión de la esquina superior a 390, 844 y 1280 px. |
| 5 | B | Indicaciones apretadas al pie de la acción | Demasiadas consignas simultáneas | B | Parcial | Corregida | Se retiran los atajos durante una consigna. El desafío espera mientras habla la entrenadora o aparece un ataque. | Comparar los dos ensayos verticales. |

## Vector Zero

El objetivo cuenta drones restantes y el desafío es un bonus aparte. El puntero rojo tiene respaldo oscuro y la mano del robot recupera contraste.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 8 | M | El objetivo y la fracción parecen dos conteos distintos | Etiquetas sin contexto | B | Parcial | Corregida | Se muestran drones restantes y, por separado, progreso del bonus. El contador desciende al acertar. | Vista, Acción y Fin. |
| 9 | M | Un cable toca el indicador rojo y se confunde con el tiro | Tangencia al proyectar el fondo | B | Pendiente | Corregida | El indicador dispone de fondo oscuro opaco que corta el cable. | Seguir el triángulo en el clip. |
| 10 | M | El brillo de la mano borra articulaciones del robot | Emisión de área grande | B | Pendiente | Corregida | Separación oscura de nudillos, silueta de dedos y menor emisión local. | Ampliar la mano de la derecha en Vista y Acción. |

## Vuelo Salvaje

Aro con doble contorno y más sombra en las alas. En vertical angosto el marcador prioriza ronda, puntos, aciertos e intentos.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 12 | M | El aro pierde contraste sobre las nubes | Trazo claro sin respaldo | B | Pendiente | Corregida | Aro con borde oscuro más grueso sobre nubes y reflejos del lago. | Vista y disparo en 844 px. |
| 13 | M | El ala clara se funde con la costa y pierde altura aparente | Fondos con luminancia parecida | B | Parcial | Parcial | Ala sombreada y filo más oscuro. El destello y las plumas vuelven a tapar el borde al registrar el acierto. | Observar sobre la orilla y las nubes. |
| 15 | B | Los encabezados chicos obligan a apartar la mirada | Tipografía uniforme | B | Pendiente | Corregida | Se agrandan números y títulos. En retrato angosto se omite la precisión instantánea para conservar ronda e intentos. | Comparar 390 px antes y después del ajuste. |

## Tenis POV

El marcador diferencia juegos de puntos. La ayuda de saque sigue el lanzamiento en individual a pantalla ancha. Cambian las tribunas y el filtro de bordes.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 18 | M | Dos columnas con ceros no distinguen juegos y puntos | Marcador sin encabezados | B | Pendiente | Corregida | Encabezados con contraste para juegos y puntos. | Acción y ensayo vertical. |
| 19 | M | El borde del techo aparece escalonado | Geometría de pocos píxeles | A | Pendiente | Parcial | Suavizado espacial sobre contrastes altos de la mitad superior. Aún se escalonan travesaños delgados durante el paneo. | Comparar líneas oblicuas al elevar la raqueta. |
| 20 | M | El público se percibe como manchas repetidas | Representación lejana de tribuna | M | Pendiente | Parcial | Se varían ancho, inclinación, altura y camiseta. Persisten siluetas y poses repetidas. | Comparar tribunas a ambos lados de la red. |

## Tiro Libre

Variación de altura, inclinación y camiseta por fila. La placa de presentación sale completa del cuadro.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 24 | M | La tribuna borrosa repite grupos | Pocos patrones a cámara larga | M | Pendiente | Parcial | Se distribuyeron indumentaria y orientación por sector, fila y ubicación. Las animaciones y densidades siguen pareciéndose. | Comparar extremos de la tribuna en Vista y Fin. |
| 25 | M | Rectángulo blanco cortado a la izquierda | Elemento periférico fuera del encuadre | B | Pendiente | Corregida | Se ocultó la placa al terminar la transición y se incluyó el margen izquierdo en su desplazamiento. | Revisar el borde izquierdo a 390, 844 y 1280 px. |

## Golf Serrano

La pelota conserva su tamaño de colisión y se lee mejor al preparar el swing y al seguir el vuelo.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 26 | A | Pelota muy pequeña contra la calle | Radio proyectado por debajo del umbral de lectura | B | Parcial | Parcial | La proyección usa píxeles CSS y el campo visual. El tono marfil separa mejor la bola en el tee. El límite de tamaño todavía permite perderla a distancia. Se conserva el radio físico. | Ver salida, carga y vuelo. Repetir en arena y contraluz. |

## Feria Nocturna

El brillo de lámparas y patos es más localizado. Los tablones tienen vetas y pintura desgastada distintas.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 34 | M | El resplandor lava colores de feria | Emisión intensa cerca de los blancos | M | Pendiente | Corregida | Menor intensidad de resplandor y lámparas, umbral más alto y menos barniz en los patos. | Comparar las dos filas y los patitos de goma en Acción. |
| 35 | B | El desgaste de la madera se repite | Textura periódica | B | Pendiente | Corregida | Diecisiete tablones con fase y desconchados propios sustituyen tres copias del patrón. | Ampliar la parte inferior del mostrador. |

## Esgrima

El perfil de la zapatilla se afina en el arco y redondea la puntera. La suela y los cordones acompañan la estocada.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 38 | M | Los pies se ven cilíndricos | Calzado con poca separación entre puntera y talón | M | Pendiente | Corregida | Once perfiles para empeine y suela, con arco, talón, puntera y cordones. Se mantiene la articulación de cada pie. | Ver pie trasero de perfil y pie delantero al avanzar. |

## Desnivel

Los cordones de piedra tienen juntas y bisel. El índice se extiende al freno y las señales de curva se elevan sobre la baranda.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 41 | A | El suelo lateral parece plano | Material de color continuo | M | Pendiente | Corregida | El borde continuo tiene ahora junta, bisel, variación de color y textura con relieve. | Ampliar los laterales en 07 y 16. |
| 42 | A | Los dedos parecen cilindros redondos | Nudillos sin separación | B | Parcial | Parcial | Se diferenciaron falanges, protectores y marcas de los nudillos. El índice busca el freno. Sigue siendo rígido al inclinar la bici. | Comparar 05, 07 y el giro en 11. |
| 45 | M | Las flechas parecen fundirse con los barrotes | Señal y baranda comparten silueta | B | Pendiente | Corregida | Se elevó la señal sobre un poste. En rectas se reemplazaron las flechas opuestas por reflectores. | Comparar Acción, 08 y 16 al salir del arco. |

## FILO

La salida deja espacio a la cámara y conserva el semáforo en casco. Las rocas comparten normales y la altura de los banderines depende del relieve.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 46 | A | Las piedras muestran caras triangulares | Malla simplificada y tono uniforme | M | Parcial | Parcial | Se subdividió la roca y se mezclaron normales entre costuras. Las siluetas grandes todavía tienen facetas, especialmente en el fondo. | Ampliar el flanco izquierdo en 06 y 07. |
| 47 | A | El banderín desaparece detrás del relieve | Poca área y línea de visión obstruida | B | Parcial | Parcial | Se estima la altura necesaria sobre la loma y se varía el paño. Pueden quedar puertas ocultas en las depresiones. | Comparar 05, 07, 08 y 10 en las dos cámaras. |
| 50 | B | Un fragmento en la esquina distrae | Recorte próximo de terreno o partículas | B | Pendiente | Corregida | Se separó la salida, se redujo el montículo y se orientaron las cintas hacia afuera. El semáforo vuelve a verse desde el casco. | Comparar 06 y Acción con las pruebas intermedias de posición. |

## BRAVA

Los dedos se pliegan sobre el canto. La sombra responde al agarre, el traje cubre la rodilla y el cabo se arquea con el salto y el agua.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 51 | A | El labio del tubo tiene puntas rígidas | Amplitud de las ondas secundarias | B | Parcial | Parcial | Se atenuaron ondas cortas y el recorte, se densificó la malla cerca del quiebre y se incorporó espuma. La transición al plano lejano aún se ve por tramos. | Comparar Acción, 03 y 05. |
| 53 | M | La correa se lee como una elipse | Curva demasiado regular | B | Parcial | Parcial | La curva depende de la holgura, velocidad, inclinación, flotación y salto. Se agregó anclaje en la cola. Al cruzar la espuma se pierde parte del trazado. | Comparar 03 y 07. La curva sigue siendo una aproximación. |
| 54 | M | Dedos unidos en la vista de casco | Silueta simple en primer plano | M | Pendiente | Parcial | Hay cuatro dedos con tres segmentos, pulgar independiente y sombra dependiente del agarre. Se separan en casco. El pulgar queda oculto y la lectura del agarre sigue ambigua. | Ver 06 y 08. Prueba numérica de separación con el agarre cerrado. |

## RASANTE

La distancia al obstáculo y los metros al suelo se muestran por separado. Las paredes incorporan veta transversal y la niebla deja ver más fondo.

| Nº | Impacto | Defecto | Hipótesis inicial | Coste | Antes | Ahora | Cambio y límite | Comprobación |
|---|---|---|---|---|---|---|---|---|
| 56 | A | La zona inferior azul da poca información de altura | Extinción atmosférica y poco contraste | M | Parcial | Parcial | Menos extinción bajo el piloto. Paso mide la distancia mínima usada por el juego y Suelo mide el desnivel vertical. La bruma aún oculta fondo en el cañón. | Ver Acción y el fondo en 04 y 08. |
| 58 | M | La roca se estira en los cortes verticales | Variación mineral de una escala | B | Parcial | Parcial | Proyección sobre dos planos en metros, estratos y más muestras en las paredes. Algunos pliegues verticales de la malla se repiten. | Ampliar 04, 06 y 07. |

## Lecturas independientes

Cuatro evaluadores recibieron archivos numerados sin el nombre de los juegos, sin el contexto de desarrollo y sin una respuesta esperada. Clasificaron las 33 observaciones como videojuego. Algunas son de la misma escena en distintas rondas. Ningún evaluador las aprobó como fotografías.

- A, ocho tomas con interfaz. En orden del 11 al 18 se revisaron Golf, Vuelo, Tenis, Feria, Vector, Tiro Libre, Pulso y Esgrima. Se detectaron el césped uniforme, la distancia entre mira y ave, la atención dividida durante el saque, objetivos repetidos, barrera rígida, avisos simultáneos y escasa separación aparente de las hojas.
- B, cuatro tomas con interfaz. RASANTE, Desnivel, BRAVA y FILO. Se señalaron la bruma al fondo, flechas enfrentadas en las rectas, escalones en la cresta de la ola y falta de visibilidad tras la loma.
- C, ocho fotogramas directos del motor sin la capa de interfaz. BRAVA 08, RASANTE 08, BRAVA 05, RASANTE 10, BRAVA 06, RASANTE 04, BRAVA 03 y RASANTE 07. Se identificaron codos y paredes angulares, la mano que parecía flotar, la correa aparentemente suelta y la regularidad del tubo. Se cambió la oclusión bajo la palma y el anclaje de la correa.
- D, doce tomas finales de Acción y el salto de BRAVA en casco. El orden fue tenis, bicicleta, snowboard, esgrima, drones, vuelo con traje, boxeo, fútbol, feria, aves, surf, golf y el salto. El evaluador reconoció el contacto con la tabla, sin distinguir con claridad si la mano la agarra o se apoya. También señaló copias del público, nudillos rígidos, nieve circular, articulaciones de maniquí, drones iguales, pliegues paralelos del cañón, proporciones caricaturescas, posturas de barrera repetidas, patos uniformes, estilo ilustrado, pelo esculpido y césped parejo.

Son lecturas cualitativas. Las tomas sin interfaz son muestras de simulación para aislar los materiales. Las comparaciones de movimiento conservan la interfaz de las partidas.
