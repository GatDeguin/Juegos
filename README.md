# FICHINES

**Convertí tu casa en un salón de arcade con solo la webcam.**

[**Jugar a FICHINES en GitHub Pages**](https://gatdeguin.github.io/Juegos/)

Abrí la biblioteca en Chrome o Edge y elegí uno de los 23 juegos. Podés jugar desde el navegador sin iniciar sesión ni activar Codespaces.

<details>
<summary>Abrir una sesión privada de desarrollo en Codespaces</summary>

[Abrir GitHub Codespaces](https://codespaces.new/GatDeguin/Juegos?quickstart=1)

Iniciá sesión con tu cuenta de GitHub. Elegí crear o reanudar el entorno. Cuando arranque, abrí **Puertos → Fichines (8080) → Abrir en el navegador** si la biblioteca no aparece sola. Mantené la visibilidad **Privada**. Podés guardar la dirección de la biblioteca en Favoritos y volver a usarla mientras ese entorno esté activo.

Para jugar a distancia no hace falta dejar encendida tu PC. [Codespaces consume tiempo de cómputo y almacenamiento](https://docs.github.com/en/billing/concepts/product-billing/github-codespaces). Cuando termines, detené el entorno desde [tus Codespaces](https://github.com/codespaces). Si volvés a un entorno anterior, actualizalo con `git pull --ff-only` y recargá la biblioteca.

</details>

También podés abrir la edición web en tu PC con Node.js 22 o posterior. Desde la carpeta del juego ejecutá `node tools/fichines-privado.mjs` y entrá en [FICHINES local](http://127.0.0.1:8080/). No necesitás compilar ni instalar dependencias para usar la edición incluida.

Usá Chrome o Edge con aceleración gráfica. Para jugar con el cuerpo, activá **Webcam** desde el menú del juego, aceptá el permiso y seguí la calibración. Podés usar la pantalla completa o duplicar la pantalla en el televisor. En **Riendas** necesitás webcam. En los demás juegos también podés empezar sin cámara.

## Tu primer minuto

Elegí la portada y apretá **?** o el botón **Y** del mando para abrir **Cómo jugar**. Vas a ver una captura de la partida, un desafío y los controles disponibles. Recorré las guías con las flechas, cerrá con Escape o entrá con **Jugar**.

Para jugar sin conexión, [descargá la edición anterior de 22 juegos en un ZIP de 462 MB](https://github.com/GatDeguin/Juegos/releases/download/nacar-cofre/Arcade-22-Nacar.zip), extraé la carpeta completa y abrí **Jugar.html**. También podés [compilar la colección](#compilar-y-verificar).

## Novedades de la biblioteca

Las últimas nueve portadas son **15 La Última Ronda**, **16 Pique**, **17 Tercer Toque**, **18 Polvareda**, **19 Apogeo**, **20 Peralte**, **21 Torrente**, **22 Nácar** y **23 Riendas**. Para elegir una con el teclado, escribí los dos dígitos seguidos y apretá Enter.

En Tenis POV, la ayuda de saque acompaña a la pelota en pantalla ancha individual. En RASANTE, **Paso** indica la separación mínima y **Suelo** muestra la distancia vertical al terreno. En BRAVA, apretá M en el aire y cambiá de cámara con C para ver el agarre del canto.

[Ver los cambios y las pruebas](informes/arcade/20261221-1344/RSI.md) · [Descargar comparaciones de partidas](https://github.com/GatDeguin/Juegos/releases/tag/arcade-rsi-2)

## Elegí el estilo de la biblioteca

Tocá la paleta de arriba a la izquierda. **Neón** muestra todas las portadas sobre una pista iluminada. **Cómic** usa viñetas de tinta y color. **Órbita** amplía el juego seleccionado y te deja recorrer las portadas con los botones o deslizando el dedo sobre la imagen grande. El navegador recuerda el estilo y las animaciones. El sonido arranca activado al interactuar. Si silenciás el menú, se mantiene en silencio en esa pestaña.

Hacé clic o tocá una portada para jugar. Con teclado, elegí con las flechas o las teclas numéricas y arrancá con Enter. **Al azar** o la tecla R sortean un juego y te dejan decidir si abrirlo. Con un mando estándar, usá la cruceta o la palanca izquierda, A para abrir y X para sortear. Los controles dentro de cada juego son los de la tabla.

| Juego | Qué podés jugar | Controles |
| --- | --- | --- |
| **Pulso Boxing** | Vega e Inés intentan salvar el gimnasio del barrio. Hay 18 rivales en tres circuitos. | J y K para golpes altos, N y M para bajos, flechas para esquivar o cubrirte, espacio para el especial. En Boxeo 3D, tirá golpes cortos al cuerpo o al rostro, cubrite las mejillas y esquivá con la cabeza. |
| **Vector Zero** | Mara y Riel deben liberar un tren de evacuación a lo largo de diez misiones y treinta sectores. | Mové la mira, hacé clic o juntá índice y pulgar. Espacio o puño para cubrirte y recargar. Protegé a los robots con cruz. |
| **Vuelo Salvaje** | Alma, Tomi y Chispa reconstruyen una ruta migratoria en 40 rondas y diez paisajes. | Marcá las aves con el mouse, tocá la pantalla o seguí el vuelo con la palma. Podés activar la pinza en el menú de cámara. |
| **Tenis POV** | Cuatro sedes y vestuario 3D. Individual contra la CPU, dobles cooperativos, versus a pantalla dividida o práctica con 20 pelotas. | J1 usa el mouse y la rueda, J2 las flechas. Para sacar, pulsá dos veces el control de saque de tu jugador (clic o espacio para J1, Enter para J2). Con cámara, mové la muñeca como una raqueta. |
| **Tiro Libre** | Fútbol para 1 a 6 personas por turnos. Tiros libres, penales, córners, centros y pases en tres estadios. | Apuntá con las flechas y mantené Espacio para cargar el tiro. Con cámara, apuntá con la mano y pateá al aire. |
| **Golf Serrano** | Golf para 1 a 4 personas por turnos, en cuatro canchas de tres hoyos. Cada jugador viste a su avatar. | Apuntá con ← y →, elegí el palo con ↑ y ↓ y mantené Espacio para cargar potencia. Soltá para golpear. También podés jugar con la pantalla táctil o hacer el swing frente a la webcam. |
| **Feria Nocturna** | Ocho casetas con récords individuales. | Elegí una caseta y apuntá con el mouse, la pantalla táctil o la palma de la mano. |
| **Esgrima** | Florete en primera persona contra la CPU. Tres dificultades y combates a 5, 10 o 15 tocados. | Mové el mouse para dirigir la hoja. Mantené el clic para extender el brazo y pulsá Espacio para la estocada. También podés usar la webcam. |
| **Desnivel** | Downhill contrarreloj por Praga en primera o tercera persona. | Girá con los puños, agachate para acelerar, echá el torso atrás para frenar y saltá para despegar. También podés usar las flechas y Espacio. |
| **BRAVA** | Surf en Punta Aguja. Una ola de 45 segundos con tres tubos, aéreos y repetición. Hasta cuatro surfistas por turnos. | Inclinate, agachate y extendé la mano elegida. Con teclado usá ← →, Espacio y M. C alterna POV y tercera persona. Esc pausa. |
| **FILO** | Snowboard en la Patagonia. Seis recorridos, cámaras POV y tercera persona y repetición con modo foto. | Con webcam, inclinate para girar y levantá las manos para frenar. Con teclado usá las flechas, Espacio para el salto y V para cambiar de vista. |
| **RASANTE** | Wingsuit por la Patagonia. Practicá 15 segundos en el Ojo de Hielo o bajá los 4 km hasta el lago. | Bajá un hombro para girar y recogé ambos codos para picar. Con teclado usá Espacio, ← → y ↑. C alterna casco y tercera persona. |
| **Liza** | Duelo medieval en primera persona contra siete rivales. Elegí Torneo, Maestro, Hasta caer o Por turnos. | Mové la espada con el mouse. Clic para estocar, clic derecho para media espada y W A S D para moverte. También podés usar la mano, un objeto de color o un mando. |
| [Chuza](docs/Chuza.html) | Bowling para 1 a 6 jugadores. Jugá la historia, practicá remates o competí por turnos. | Movete con ← → y elegí el efecto con ↑ ↓. Mantené Espacio y soltá para tirar. Con webcam, balanceá el brazo con la mano vacía. |
| [La Última Ronda](docs/Ultima-Ronda.html) | Dardos en un bar. Desafiá a cuatro rivales o jugá por turnos con hasta cuatro personas. | Apuntá con el mouse y soltá el clic cuando se cierre el aro. Con webcam, juntá el pulgar y el índice y abrilos al lanzar. |
| [Pique](docs/Pique.html) | Básquet en primera persona en tres canchas. Practicá triples y jugá uno contra uno. | Movete con W A S D, cambiá de mano con E y soltá Espacio en lo alto del salto. Con webcam, extendé los brazos para tirar. |
| [Tercer Toque](docs/Tercer-Toque.html) | Vóley en cuatro sedes. Entrená la recepción, el armado y el remate antes de empezar la gira. | Apuntá y hacé clic cuando llegue la pelota. Con webcam, juntá los brazos para recibir, levantá las manos para armar y bajá el brazo para rematar. |
| [Polvareda](docs/Polvareda.html) | Motocross en tres circuitos. Corré contra el pelotón, practicá saltos o competí por turnos. | Acelerá, frená y doblá con las flechas. Mantené Espacio y soltalo al final de la rampa. Con webcam, incliná el torso para acelerar o frenar y girá los puños para doblar. |
| [Apogeo](docs/Apogeo.html) | Del eclipse al rescate en el mar. Cuatro reparaciones, viaje de regreso y duelo por turnos. | Apuntá al aro y mantené el clic o juntá índice y pulgar. Soltá al acoplarte. |
| [Peralte](docs/Peralte.html) | Descenso en longboard en primera persona por Punta Dorada. | Inclinate para girar, agachate para acelerar y levantá una mano para frenar. También podés jugar con las flechas o la pantalla táctil. |
| [Torrente](docs/Torrente.html) | Rafting en primera persona por un río de montaña de 2,4 km con rápidos, grutas, lagos y cuatro saltos. | Bajá un hombro para girar y subí y bajá una mano para remar. También podés usar ← → y Espacio o tocar la pantalla. |
| [Nácar](docs/Nacar.html) | Buceo en primera persona. Juntá nueve perlas y abrí el cofre del fondo, solo o por turnos con hasta cuatro personas. | Mové la cabeza, el mouse o el dedo. También podés usar las flechas. Acercate a la cámara o mantené Espacio para acelerar. |
| [Riendas](docs/Riendas.html) | Cabalgá por Misiones y regresá con un vecino antes de la crecida o cruzá el desierto para entregar medicinas. [Guía y pruebas](src/crecida/README.md). | Requiere webcam. Inclinate a los lados, acercate para galopar o alejate para ir al paso. Bajá la cabeza al pasar bajo ramas y al llegar a la casa. |

## Torrente

Abrí `Torrente-Offline.html` en Chrome o Edge con aceleración gráfica, o elegí la portada **21** en `Jugar.html`. En **Jugar con webcam**, aceptá el permiso de video y mostrá ambos hombros durante un segundo. Podés jugar sentado. Bajá el hombro del lado al que querés ir. Para remar, levantá una mano hasta el hombro y bajala rápido. La cámara se procesa en el dispositivo. Si perdés el encuadre, la partida se pausa sola.

La corriente te lleva hasta el Lago Austral. Las rocas y las orillas te frenan. Pasá entre las boyas amarillas para ganar velocidad. Cada puerta perdida suma dos segundos al tiempo final. El navegador guarda tu mejor marca.

Con teclado, usá **← →** o **A y D** para girar y mantené **Espacio** para remar. En pantalla táctil, mantené pulsado un lado para girar y tocá el centro para remar. Con **Esc** pausás, recalibrás o cambiás el control. **F** alterna la pantalla completa y **M** el sonido. En **Ajustes** podés reducir el balanceo o activar gráficos ligeros.

Compilá las dos ediciones con `node tools/torrente.mjs`. Ambos HTML incluyen el detector y se pueden abrir sin conexión. Si usás un servidor, la cámara necesita HTTPS o localhost. Usá `node tools/test-torrente.mjs` para probar ambas ediciones con una cámara simulada y `node tools/torrente-run.mjs` para una bajada completa en Chrome.

Torrente usa [Three.js](docs/licencias/three.txt), [MediaPipe Tasks Vision y Pose Landmarker](docs/licencias/Apache-2.0.txt), [Archivo](docs/licencias/archivo.txt) y [Barlow Condensed](docs/licencias/barlow-condensed.txt). Consultá el [origen del arte](src/torrente/Arte.md) y la [guía de gráficos y simulación](src/torrente/Graficos.md).

## Peralte

Abrí **Peralte.html** o marcá **20** y Enter en la biblioteca. Bajá los 1,8 km de Punta Dorada y tratá de pasar entre las 24 banderas dobles turquesas. Cada puerta descuenta 1,5 segundos al llegar. Los conos y la banquina reducen la velocidad. El navegador guarda tu mejor tiempo.

Con **Jugar con webcam**, permití el video y mostrá la cara y los hombros. Quedate en el centro con las manos bajas hasta completar la calibración. Inclinate hacia el lado donde querés girar y volvé al centro para seguir recto. Agachate un poco para acelerar. Levantá una mano por encima de la nariz para frenar. Si salís de cuadro, el juego se pausa. Podés recalibrar desde la pausa o seguir sin cámara.

Con teclado, usá **← →** para girar, **↑** para acelerar y **↓** para frenar. También funcionan **W A S D**. En el celular mantené pulsados los botones de la pantalla. Con **Esc** o el botón de pausa podés interrumpir o reiniciar la carrera.

Para generar las dos versiones autónomas, ejecutá `node tools/peralte.mjs`. Usá `node tools/test-peralte.mjs` para probar la edición local y agregá `--web` para la de `docs/`. Peralte usa [Three.js](docs/licencias/three.txt), [MediaPipe Tasks Vision y Pose Landmarker](docs/licencias/Apache-2.0.txt), [Archivo](docs/licencias/archivo.txt) y [Barlow Condensed](docs/licencias/barlow-condensed.txt). La portada y el panorama se crearon con ImageGen. Los efectos se sintetizan con Web Audio. La detección se ejecuta en el equipo, sin grabar ni transmitir video.

## Nácar

Elegí **22 · Nácar** en la biblioteca · [Descargá solo Nácar](https://github.com/GatDeguin/Juegos/releases/download/nacar-cofre/Nacar.html) · [Guía técnica](src/nacar/EFECTOS.md) · [Créditos](docs/licencias/nacar.txt)

Cuando juntás la novena perla, el reloj y el oxígeno se detienen. Para soltar el candado oxidado, arrastrá tres veces hacia abajo. Después deslizá hacia arriba para levantar la tapa. Con webcam, bajá la cabeza y volvé al centro entre tirones. Levantala para abrir. También podés hacer un clic, tocar la pantalla o pulsar **Espacio** o **A** en cada paso.

Con **Jugar con webcam**, permití el acceso al video y mantené la cara centrada hasta que se llene la barra. La cámara se procesa localmente. Mové la cabeza hacia los lados, arriba o abajo para dirigir al buzo. Si perdés el encuadre, la partida se pausa sola. Con **C** podés recalibrar.

El buzo avanza solo. Mantené la perla en la mira hasta alcanzarla. Las medusas rosas te quitan ocho segundos de aire y las burbujas con un **+** te devuelven hasta siete. Para pausar o cambiar el control, usá **Esc** o el botón de pausa. El navegador guarda el mejor tiempo.

## Liza

Elegí la portada **13** de Liza. Para practicar sin cámara, entrá en **Maestro** y elegí **Mouse o mando**. Llevá la hoja atrás antes de cada tajo y cambiá de lado para que el rival no anticipe el golpe.

Con **Tu mano**, cerrá el puño como si agarraras la empuñadura. Acercalo a la cámara para la estocada y mostrá la otra mano para la media espada. Con **Un objeto**, usá un fibrón de color vivo y seguí la calibración. Para volver a elegir juego, tocá **Biblioteca** en el menú de Liza.

[Ver las mejoras y pruebas de la versión original](informes/liza/20261221-2010/RSI.md).

## BRAVA

Al seleccionar la portada con las animaciones activadas, vas a ver un aéreo en tercera persona y el interior del tubo en POV. La espuma conserva la curva que trazaste en el agua. Con **C** podés cambiar de vista mientras surfeás y en la repetición.

Probá el primer tubo en **Atardecer** y pulsá **C** para alternar entre POV y tercera persona. Fijate cómo cambia la luz sobre el neopreno al entrar y cómo se abre el agua junto al canto de la tabla al girar. La calidad alta usa iluminación HDR interna en equipos compatibles. Si necesitás más fluidez, elegí **Eco**.

Si perdés el equilibrio, la cámara sigue al surfista al caer al agua. Pulsá **C** para cambiar de vista durante la caída o elegí **Omitir**. Después usá **Ver caída** para revisar el impacto desde ambas cámaras, en pausa o a media velocidad. [Capturas y pruebas de las caídas](informes/brava/CAIDAS.md).

En **Personalizar** elegí de uno a cuatro surfistas, control, tabla y calidad gráfica. **Sudestada** cambia la luz y suma ráfagas que te alejan de la pared. En los turnos, una caída vale cero. Si dos personas igualan en puntos, gana quien haya completado más líneas. La cámara se calibra al comenzar cada turno.

Para lograr una **línea perfecta**, permanecé tres segundos en el tubo, rozá la pared con la mano durante un segundo seguido y aterrizá el aéreo. Podés conseguir tres en una ola.

- En **Sentado** encuadrá los hombros y la cadera. Bajá ambos hombros para comprimirte y enderezate para saltar. **Zurdo** intercambia las manos de control y mantiene al surfista virtual sobre la misma pared. **Gestos cortos** aumenta la sensibilidad.
- Para un **cutback**, girá fuerte hacia la izquierda durante medio segundo y recuperá hacia la derecha antes de que cierre la ola. Da velocidad y 260 puntos por el multiplicador. Podés sumar uno por serie. Con mando estándar usá el stick izquierdo para girar, A para agacharte y X para extender la mano.
- De pie, mostrá hombros, caderas y rodillas durante la calibración. Incliná el torso para girar y bajá la cadera al entrar al tubo. Subí hacia la derecha y extendé la mano para rozar el agua. Mantené la mano izquierda levantada medio segundo para alternar la cámara.
- En la rampa, estirá las piernas para saltar y volvé a flexionarlas antes de aterrizar. Con teclado soltá Espacio y apretalo otra vez.
- Para hacer un **grab**, extendé la derecha o mantené **M** en el aire. Sostené el agarre del canto y aterrizá con las rodillas flexionadas para sumar el bonus.
- Al terminar, **Mejores 8 s** prioriza los roces, los aéreos y las recepciones. **Cine** pasa a POV en el tubo y sigue el salto desde afuera. Con **C** recuperás el control. Podés revisar la maniobra a **0,5×**, bajar una **Foto** en PNG o usar **Guardar 8 s** en los navegadores compatibles. El video se graba a velocidad normal con el sonido del juego si lo activaste, en MP4 o WebM según el navegador. Solo se exporta la escena 3D. La cámara se procesa en el dispositivo y se apaga al volver al inicio o terminar la ola.

Requiere WebGL 2. Generá las versiones web y autónoma con `node tools/brava.mjs`. Abrí `Brava-Offline.html` para jugar sin conexión. Ejecutá `node tools/test-brava.mjs` para probar ambas versiones con una entrada de video simulada. Consultá las [capturas y pruebas de BRAVA](informes/brava/RSI12.md) y el [prompt adaptado a surf](informes/brava/PROMPT-SURF.md).

## RASANTE

En **Vuelo completo** arrancás de pie en la cornisa de La Aguja. Con **Espacio** o un toque, el piloto se agacha, toma impulso y abre el traje en la caída. Con webcam, quedate en el centro tras calibrar, con los pies en el piso. El reloj y el fantasma arrancan al entrar en el recorrido. Para ver el salto desde afuera, llevá la repetición hasta el extremo izquierdo y elegí **Órbita**.

[Descargá RASANTE sin conexión](https://github.com/GatDeguin/Juegos/releases/download/rasante-audio/Rasante-Offline.html) · [Mirá y escuchá 12 segundos de vuelo](https://github.com/GatDeguin/Juegos/releases/download/rasante-audio/Rasante.mp4) · [Compará 11 escenas en primera persona](https://github.com/GatDeguin/Juegos/releases/download/rasante-guantes-pov/Rasante-POV.zip)

Pulsá **C** para ver desde el casco cómo se flexionan los dedos durante los giros y cómo cambia la luz sobre los guantes al entrar al arco. [Modelo y pruebas de la cámara de casco](informes/rasante/Guantes-POV/Revision.md) · [Historial de la edición RSI 13](informes/rasante/RSI13/Memoria.md)

Elegí **Ojo de Hielo** para probar el arco. Cuando aparezca la bifurcación, inclinate a la derecha para atravesarlo o a la izquierda para rodearlo. Volvé al centro antes del espejo. En **Vuelo completo**, esquivá también la aguja del bosque. Al cruzar la meta, llevá una mano al hombro, pulsá Espacio o tocá la indicación. Tenés 8,1 segundos de apertura y planeo sin indicadores. Girá con los hombros y frená acercando ambos brazos al torso, pulsando ↓ o arrastrando hacia abajo.

En **Traje y duelo local** elegí tu color o competí por turnos en la misma pantalla. La mejor racha a menos de dos metros da un punto por metro entero. Cada reinicio resta 30 puntos. Desempata el menor tiempo. Los récords de la dupla se guardan separados de tu partida individual.

- Con **webcam**, seguí la línea punteada y sostené cada postura hasta que avance la calibración. Podés usar solo los hombros y hacer giros cortos. Si salís del cuadro, el reloj se pausa. Mové la cabeza para mirar a los lados sin girar las alas. Desde la pausa podés fijar la mirada o elegir **Recalibrar** para cambiar de postura sin perder el vuelo. El procesamiento es local.
- Con **teclado**, saltá con Espacio, girá con ← → y mantené ↑ para picar. En una pantalla táctil, tocá para salir y arrastrá en la dirección del giro o hacia arriba para picar.
- **C** cambia la vista, **H** oculta los indicadores, **P** abre la pausa y **R** vuelve al último control con dos segundos de penalización. En la pausa podés apagar la guía de giro, fijar el horizonte y ajustar el sonido y la calidad. Con **Horizonte fijo** se desactivan el balanceo, la ampliación extra del campo visual y las estelas de partículas.
- Volá a menos de dos metros de la superficie para encadenar metros rasantes. Cada recorrido guarda tus récords de tiempo, cercanía y distancia continua.
- **G** muestra u oculta el fantasma de tu vuelo limpio más rápido desde esta actualización. Completá una ruta sin choques ni reinicios para guardarlo. La diferencia se calcula en el mismo punto del recorrido. Un valor negativo indica que vas ganando. Solo se guarda la trayectoria del traje en este navegador.
- En la repetición, **O** o **Órbita** pausa el vuelo. Arrastrá para girar y usá la rueda o dos dedos para cambiar el zoom. Usá ← → para avanzar de a un cuadro, **Mejor paso** para volver al punto más cercano y **Foto** para descargar el PNG sin indicadores ni webcam.
- **M** activa o silencia el sonido. Con auriculares podés ubicar las paredes, escuchar el roce del aire sobre el hielo y sentir cómo se tensa la vela al abrirse. La mezcla cambia entre la cámara de casco y la tercera persona.
- **E** graba hasta 12 segundos de juego sin webcam. Si activaste el sonido antes de grabar, el WebM incluye el audio del juego en navegadores compatibles. El micrófono queda fuera de la grabación. Para incluir la webcam, elegí **Grabar 12 s con mi imagen** en la pausa. Descargá el clip en la pausa o al terminar.

Para generar las dos versiones ejecutá `node tools/rasante.mjs`. El archivo `Rasante-Offline.html` incluye el detector de pose. Las dos vistas de la biblioteca se generan con `node tools/test-rasante-horizon.mjs --library` desde el mismo instante del vuelo.

## FILO

Probá **Escuela** para aprender a enlazar puertas. Después elegí **La cornisa** para bajar 4,8 km con 920 m de desnivel. También podés entrar directamente al bosque, al parque, al glaciar o a la bajada nocturna. En **Equipo** cambiá la campera, la tabla, el pie delantero y la cámara inicial.

- Con **webcam**, elegí jugar de pie o sentado. Centrate y después inclinate a cada lado cuando lo pida la pantalla. Incliná el torso para girar, levantá ambas manos para frenar y flexioná para acelerar o pasar bajo el tronco. Enderezate para saltar sin despegar los pies del piso. En el aire, girá el torso o acercá una mano a la rodilla para hacer un Indy. Si perdés el encuadre, el juego frena y se pone en pausa.
- Con **teclado**, girá con ← y →, acelerá con ↑, frená con ↓ y derrapá con Mayús izquierda. Mantené Espacio y soltá para saltar. En el aire usá G para agarrar la tabla y A o D para rotar. V alterna las cámaras y Esc pausa. R rebobina hasta un apoyo seguro y suma tres segundos.
- Con **mando**, usá la palanca izquierda para doblar, A para cargar y soltar el salto, B para frenar, X para cambiar la cámara, Y para el Indy y la palanca derecha para girar en el aire. En celular usá los botones en pantalla.
- Al llegar podés compartir el resumen o revisar tu bajada desde cuatro ángulos, avanzar cuadro a cuadro con la barra, cambiar la velocidad y guardar una foto. La repetición reconstruye la trayectoria en memoria. La webcam se procesa en el dispositivo y el video queda fuera de la repetición. El navegador recuerda tus ajustes y tu mejor tiempo por ruta.

## Desnivel

Elegí **09 · Desnivel** en la biblioteca. Para comparar las vistas de Praga, abrí `desnivel/mirador.html` en el mismo servidor · [Descargá el juego sin conexión](https://github.com/GatDeguin/Juegos/releases/download/desnivel-forja/Desnivel-Offline.html)

En **Calidad · Alta**, podés activar o desactivar **Ray tracing** desde el mapa o la pausa. En equipos compatibles con WebGL 2 y renderizado HDR, los adoquines mojados, el vidrio y el bronce reflejan también objetos fuera de cámara. El juego usa un rebote y geometría simplificada para la bici y el ciclista. **Calidad · Ligera** desactiva el trazado de rayos.

Desde el mirador bajás entre tilos, cúpulas, balcones con geranios y tejados hasta el Moldava. Para ver el salto sobre el tranvía, elegí **Calidad · Alta** y **Practicar salto**. Con **C** alternás entre la vista del casco y el seguimiento de la bici. Podés cambiar a **Ligera** desde la pausa. [Escenas y pruebas de esta versión](informes/desnivel/Mirador.md) · La comparación anterior de iluminación está en `desnivel/praga.html`.

Elegí **Jugar con webcam** y seleccioná la vista inicial. En **Calibrar webcam**, aceptá el permiso de video, parate de frente con los pies visibles y sostené un manubrio imaginario un segundo. Levantá ambas manos por encima de los hombros para pasar a la práctica. Bajalas y repetí el gesto para largar. Durante la carrera, el mismo gesto alterna entre POV y tercera persona.

- Para doblar a la derecha, acercá el puño derecho al pecho y estirá el izquierdo. Para doblar a la izquierda, invertí las manos. En modo **Mixto** también podés bajar el puño del lado al que querés ir. En la práctica o la pausa podés elegir solo **Inclinación** o **Profundidad**.
- Agachate un poco para acelerar y echá el torso hacia atrás para frenar. En posición neutra la bici sigue rodando. Para ajustar un giro o el freno, tocá el botón correspondiente durante la calibración y sostené el gesto hasta que termine la cuenta.
- Bajá las dos manos por debajo de la cadera un segundo para pausar. Levantalas por encima de los hombros para seguir.
- Dejá espacio libre alrededor y hacé un salto corto para despegar. En los tejados, ganá velocidad y saltá cuando aparezca el aviso para cruzar sobre el tranvía. También podés tomar el puente de la izquierda. Tras una caída volvés al último control y el reloj sigue corriendo.
- Con las flechas o WASD manejás la bici. Espacio salta, C cambia de vista, V oculta o muestra la webcam, R reinicia y Esc pausa. En pantalla táctil usá los botones. Si perdés el seguimiento, volvé al encuadre o elegí **Seguir sin cámara**.

El recorrido tiene 1,28 km y 162 m de desnivel en tres sectores. Al llegar, podés comparar tus parciales con tu mejor marca local y volver a ver tu salto más largo desde tres ángulos. Elegí **Practicar salto** en el mapa para repetir los 96 m del tranvía sin afectar tu récord. El cartel cuenta los metros que faltan hasta el aviso de salto.

Activá **Sonido** en el menú, la pausa o la repetición. También podés pulsar **M** durante la carrera. La bici suena distinto en adoquines, escaleras y madera. En el salto se oyen la rueda libre y el viento. Probá cambiar de cámara con **C** para escuchar la diferencia desde el casco.

En **Ver repetición**, podés pausar y **Guardar foto** o elegir **Crear clip** para descargar ocho segundos con POV, tercera persona y una toma lateral en cámara lenta. El video se guarda en MP4 o WebM en navegadores compatibles. Si activaste el sonido, el clip incluye la mezcla del juego. El micrófono, los indicadores y la imagen de la webcam quedan fuera de la grabación. Para cancelar, tocá **Cancelar** o apretá Esc. El juego procesa la pose en tu equipo y apaga la webcam al terminar o volver al menú.

[Ver las mejoras de práctica, control y repetición](informes/desnivel/RSI3.md).

[Ver el antes y después del salto y las pruebas de control](informes/desnivel/RSI2.md).

## Feria Nocturna

Probá Aro-Botella, Dianas Rebatibles, Martillo de Fuerza, Patitos y Rifle, Látigo Revienta Globos, Tumbalatas, Golpea al Topo y Canasta. Cada caseta explica el gesto que necesitás. En la galería de patitos, apuntá y hacé clic para disparar un corcho. En los juegos de lanzamiento, mantené el botón, mové el mouse y soltá. Con **Menú** o **Esc** volvés a las casetas. Al terminar una ronda se guarda tu mejor puntaje en el navegador.

Con **Activar cámara**, apuntá con la palma y mantenela sobre una caseta para entrar. Cerrá la mano para agarrar y abrila para soltar. En la galería, juntá el pulgar y el índice para disparar. Para volver al mouse, elegí **Desactivar cámara**.

## Esgrima

Elegí **Principiante**, **Club** o **Élite**, la cantidad de tocados y la calidad de imagen. Si usás la mano izquierda, marcá **Soy zurdo/a**. Pulsá **En garde** y esperá la señal **Allez**. Apuntá al peto metálico del rival. Una parada seguida de una respuesta te da prioridad.

- Con **mouse y teclado**, apuntá moviendo el mouse. Mantené el clic para extender el brazo y usá Espacio o el clic derecho para hacer el fondo. Avanzá o retrocedé con W y S o ↑ y ↓.
- Para **mover la guarda sin cambiar la dirección de la punta**, mantené Shift y mové el mouse. Con Shift y la rueda regulás la extensión. Con la rueda sola o Q y E girás el florete sobre su eje. Pulsá R para volver a la guardia inicial.
- Con **webcam**, parate de frente a dos o tres metros y quedate en guardia, con la mano vacía y el brazo visible. Mové el brazo para desplazar la guarda. Incliná la muñeca para dirigir la punta y girá el puño para rotar la hoja. La cámara estima tres desplazamientos y tres rotaciones. Si deja de distinguir los nudillos, el antebrazo sigue guiando la hoja, con menos precisión para los giros. Para recalibrar, volvé a la guardia y pulsá R.
- Calibrá con el codo flexionado. Una extensión rápida hacia el peto inicia el fondo. Recogé el brazo entre estocadas. Si quedaste lejos, sostené la extensión para acortar distancia. También podés acercarte o alejarte un poco de la cámara. La asistencia al extender se limita a pequeños desvíos cerca del peto. La punta todavía tiene que hacer contacto. C muestra u oculta la vista previa de la cámara. Esc vuelve al menú y apaga la cámara.

## Golf Serrano

En **Niebla** podés elegir **Auto**, **Sin niebla** u **Original**. Auto conserva una bruma baja en Bosque y Costa y despeja las demás canchas. Durante la ronda, abrí **☰** para cambiarla sin perder el turno. La elección se guarda en este navegador.

[Descargá Golf Serrano](https://github.com/GatDeguin/Juegos/releases/download/golf-visibilidad/Golf-Offline.html) · [Compará las 12 salidas](informes/golf/20261221-1634/visibilidad.md)

Antes de empezar elegí la cancha: **Sierra**, **Costa**, **Bosque** o **Desierto**. Para jugar con otras personas en el mismo equipo tocá **Sumar jugador**, hasta cuatro. Juega siempre quien está más lejos del hoyo y un cartel avisa de quién es el turno. Podés ganar por total de golpes o por hoyos ganados.

En **Vestir** cambiás cuerpo, cara, pelo, gorra, ropa y colores de cada avatar. Los jugadores y la última cancha se guardan en este navegador. Si el juego va lento, bajá la **Calidad de imagen** en la misma pantalla.

Elegí **Jugar sin cámara** para empezar con teclado, mouse o pantalla táctil. Tocá la cancha o pulsá Espacio para saltear el vuelo de presentación. Mirá la distancia al hoyo y la flecha del viento antes de elegir un palo.

- **Teclado o mouse**. Con ← y → apuntás. Con ↑ y ↓ cambiás de palo. Mantené Espacio, Enter o el botón del mouse sobre la cancha y soltá al llegar a la potencia que buscás. Pulsá C para cambiar de vista, 1 a 5 para elegir una en particular y H para ocultar el marcador.
- **Pantalla táctil**. Usá las flechas para apuntar y los botones de palo para elegir con qué pegar. Mantené el dedo sobre la cancha y soltá para golpear. Tocá **Cámara** para cambiar de vista.
- **Jugar con cámara**. Ubicate de frente y de cuerpo entero, a unos 2,5 a 3 metros de la webcam. Extendé un brazo al costado para apuntar, levantá una mano para cambiar de palo o levantá las dos separadas para cambiar de vista.
- **Swing**. Juntá las manos a la altura de la cadera y quedate quieto hasta ver **¡LISTO!**. Sin sostener ningún objeto, llevá las manos hacia cualquiera de los dos lados y volvé pasando por el centro. La velocidad al cruzarlo regula la potencia. Para el putt usá un recorrido más corto. Ajustá la sensibilidad con + y −.
- **Si se pierde el seguimiento**, volvé a la postura inicial con ambas manos visibles y esperá **¡LISTO!**. Si se desconecta la webcam, podés elegir **Reintentar cámara** o seguir con los controles manuales.

## Tiro Libre

[Descargá solamente Tiro Libre para jugar sin conexión](https://github.com/GatDeguin/Juegos/releases/download/tiro-libre-continuidad/Tiro-Libre-Offline.html) · [Pruebas y cambios de esta versión](informes/tiro-libre/20261221-1534/partido.md)

En **Elegir jugada** podés armar una serie de 3, 5, 7 o 10 tiros por persona. Para probar todo elegí **Copa mixta** y 7 turnos. Se alternan penal, tiro libre, córner, pase atrás, centro al área, falta lateral y larga distancia. También podés repetir cualquiera de las siete jugadas. En los penales el arquero parte sobre la línea, sin barrera y sin viento.

En **Multijugador y avatar**, elegí de una a seis personas en el mismo dispositivo. Seleccioná el nombre de cada participante para editar nombre, dorsal, equipo, rostro, piel, cabello, botines y pie hábil. **Girar avatar** muestra el frente o la espalda. Los perfiles se guardan en este navegador. Tocá **Listo**, elegí con o sin cámara y pasá el control cuando aparezca **Tu turno**. Para seguir pulsá **Estoy listo**, Enter o levantá las dos manos si jugás con cámara.

Cada participante enfrenta la misma posición, viento y disposición de la defensa en su turno. La racha, los goles y los puntos son individuales. Gana quien tenga más puntos. Los goles desempatan y, si también coinciden, se comparte el puesto. **Revancha** conserva los perfiles y borra el tanteador. **Pausa → Cambiar partida** vuelve al vestuario y abandona la ronda.

**Segundas jugadas.** Si el arquero da rebote o la pelota vuelve del palo, la barrera o un rival, seguí mirando el área. Los compañeros buscan el contrarremate. Desde un ángulo cerrado pueden tocar atrás si hay un compañero libre. Los defensores cubren, disputan la pelota y despejan. Todo cuenta como un solo tiro y podés revisar los contactos con **N**.

**Centros y pases.** La mira se mueve en el área de recepción. Apuntá al círculo dorado y soltá en verde. En un córner o centro buscá la cabeza del compañero que entra al área. Para el pase atrás apuntá bajo. Si llega a la pelota, el compañero define automáticamente de cabeza, de volea o de primera según la altura. La precisión de la entrega influye en el segundo remate. Un defensor puede cortar el pase. Cada gol asistido suma 75 puntos extra y podés buscar ambos contactos en la repetición.

**Estadios.** El Monumental del Sur arranca de noche, Dársena Norte al atardecer con llovizna y el Estadio de la Sierra de día. Podés cambiar el clima en Ajustes. Las tres sedes comparten la base del estadio y tienen escenografía, cartelería y luz propias. Usá **Ver estadio** para recorrerlas desde la portada. Con auriculares se distinguen las dos cabeceras, la dirección de los contactos y los aplausos tras una atajada. En Ajustes podés equilibrar la tribuna y los sonidos de cancha.

Con **Jugar sin cámara**, tocá el arco o arrastrá la mira con el mouse o el dedo. Mantené **Patear** y soltá cuando el indicador llegue a la zona verde. Sin soltar, arrastrá a izquierda o derecha para curvar la pelota. Arrastrá hacia arriba para que caiga o hacia abajo para que flote. En la técnica rasante se conserva la altura baja. Con las ayudas activas también podés elegir el efecto en el recuadro antes de cargar. Con teclado, apuntá con las **flechas**, mantené **Shift** para afinar la mira y cargá con **Espacio**. **Q/E** ajustan el efecto lateral y **W/S** cambian la caída. **R** centra la mira y quita el efecto.

Con **Z** o **Ajustes → Pie de remate** elegí si querés patear de derecha o de zurda. Cambian la carrera, el apoyo, el perfil de la pegada y la posición de las cámaras. Con la cámara corporal se usa la pierna que movés.

Cambiá la técnica con **B**, el botón **Técnica** o desde **Ajustes**. Usá el **empeine** para pegarle con potencia, el **interior** para rodear la barrera y el **rasante** para buscar el hueco cuando salta. La cuarta técnica, **Caída rápida**, le da más giro hacia adelante. Probá apuntar alto con tres cuartos de potencia y mirá cómo baja después de superar la barrera. La técnica queda guardada para la próxima vez.

**Peso y presión.** El balón arranca en 430 g y 0,85 bar. En **Ajustes** podés elegir 410, 430 o 450 g y 0,65, 0,85 o 1,05 bar. Probá **Repetir posición** con el viento en cero y cambiá una sola cosa por vez. A igual pegada, la pelota más pesada sale un poco más lenta y el viento la desplaza menos. Una pelota más blanda se comprime más y pica más bajo. Si cambiás estos valores durante una jugada, se aplican al tiro siguiente.

Con un toque corto la pelota puede quedar a mitad de camino. Para pegarle fuerte buscá la franja verde, entre el 72 y el 90 %. En el césped, el giro hacia adelante ayuda a conservar velocidad después del pique y el giro hacia atrás frena la pelota. El remate se juega a velocidad normal por defecto. Para recuperar la desaceleración automática, activá **Cámara lenta cerca del arco**.

Con **T** mostrá u ocultá la trayectoria. La guía celeste usa el peso y la presión que elegiste. Comparte con la pelota el cálculo de las ráfagas según la altura y la posición, el efecto, la humedad y el pique. Antes de cargar usa un 75 % de potencia o la potencia anterior si repetís posición. Al cargar se actualiza y estima si el tiro pasaría al costado, por encima o por debajo de la barrera durante el salto. La precisión del golpe, un tiro con poca rotación o un desvío pueden cambiar el resultado. En **Repetir posición**, la curva ámbar muestra el tiro anterior y la marca en la barra indica cuánta potencia usaste.

**H** alterna entre la transmisión y las ayudas. **V** cambia de cámara y las teclas **1 a 7** eligen TV, tercera persona, primera persona, cinemática, arquero, dron o transmisión lateral. Con **7** mirás desde la platea, con el arco, el ejecutante y la barrera en cuadro. Con **P** pausás. Mientras aparece el resultado, tocá **Ver jugada** o pulsá **L** para repetir el tiro. Arrastrá la barra de tiempo para revisar cualquier instante. Las marcas señalan el golpe, la altura máxima y los contactos con el césped, los jugadores, los palos y la red. Tocá el nombre del siguiente momento o pulsá **N** para ir a él. **Mayús + N** vuelve al anterior. El panel muestra velocidad en km/h, distancia entre la parte inferior de la pelota y el piso en metros y giro en revoluciones por minuto. **J** vuelve al impacto, **K** pausa o reanuda, **A** cambia el ángulo y las flechas horizontales recorren los cuadros. Con **Shift** cada paso dura una décima de segundo. Tocá la velocidad para alternar entre ¼, ½ y velocidad normal. Para saltar la repetición, usá **Continuar** o **Enter**. Con cámara también podés **levantar las dos manos**. Dejá las muñecas visibles a la altura de la cara durante algo más de medio segundo, hasta que se llene el botón. También funciona si detenés el video con **K**. Bajá las manos antes de volver a levantarlas para confirmar otro turno. Al terminar la ronda, **Enter** inicia otra.

Con **Órbita** o **O** girás alrededor de la pelota, incluso con la repetición detenida. Arrastrá con el mouse o con un dedo. Para acercar o alejar la cámara usá la rueda, dos dedos o los botones **+** y **−**. Con teclado girá con **Q/D** y **W/S**, y ajustá la distancia con **+** y **−**. Tocá la distancia o pulsá **0** para restablecer el encuadre. Al buscar otro contacto con **N** se conserva el ángulo. Volvé a pulsar **O** para recuperar la cámara anterior.

Durante la repetición, pulsá **A** hasta llegar a **Cabecera** para ver el tiro desde la tribuna, detrás de la red. Volvé a pulsar **A** para pasar a **Barrera** y ver de frente cómo se protegen los defensores. Con **J** y tres pulsaciones de **Mayús + →** podés comparar los apoyos justo antes de que llegue la pelota. Ambos ángulos se pueden elegir también en la pausa para guardar una foto.

**Modo foto.** Pulsá **P** y elegí un encuadre. Con **I** o **Guardar foto** descargás el PNG sin ayudas ni marcador. **Vista actual** conserva la cámara de juego. **Vista con apertura** mantiene la perspectiva y calcula el foco con una lente virtual. **Prensa · línea de campo** compara cuatro puestos junto a la cancha. Busca el ángulo con menos jugadores delante de la pelota y anticipa el movimiento durante el vuelo. También podés elegir la transmisión lateral, dos primeros planos de la pelota, el teleobjetivo que sigue el vuelo, la banda, detrás del arco, el área chica o la tribuna alta.

Para fotografiar el remate, abrí la repetición con **L**, pulsá **J** y avanzá con las flechas. Podés pausar en cuanto llegás al evento, incluso antes de que se dibuje el siguiente cuadro. Con la cámara automática, los piques y las atajadas tienen un encuadre lateral al detenerte en el evento. La órbita sigue bajo tu control. Desde **Ajustes → Foto** podés cambiar entre 8, 24, 48 y 120 muestras de la escena. Más muestras reducen el ruido y tardan más. Los encuadres ópticos requieren soporte HDR en WebGL. En el modo de pausa podés elegir un obturador de 1/250, 1/640, 1/1250 o 1/3200 s. Usá **1/250 s** con el teleobjetivo para ver el barrido del fondo. Para congelar un roce con el guante, probá **1/3200 s** con **Órbita** y **Vista con apertura**. En equipos sin ese soporte, elegí **Vista actual**.

Para comparar tomas con la misma calidad, elegila en **Ajustes** antes de patear. La calidad automática se puede volver a activar allí. El bloque **TiroLibre** del PNG guarda el encuadre, los parámetros de la cámara, la calidad, la luz, la pelota, el viento y el momento de la jugada. No incluye video ni datos de seguimiento corporal.

El arquero tarda más en leer el tiro cuando la barrera le tapa la pelota. El alcance de las manos, la velocidad de llegada y la humedad influyen en si logra retenerla o la despeja. El contacto se calcula entre pasos de la simulación, desde la punta de los dedos hasta el botín. Un roce con la punta de los dedos puede desviar la pelota sin atraparla. La repetición recupera la posición y dirección de las gotas, las pisadas, la marca de la pelota, la reacción del público, los flashes, la exposición, la mirada y el cierre de los dedos. El estadio y los jugadores se renderizan en 3D. Las texturas del césped, los retratos y los espectadores incluyen ilustraciones generadas para este juego.

En **Ajustes** podés elegir el día, el atardecer o la noche. En **Precipitaciones** elegí sin lluvia, llovizna o lluvia intensa. La lluvia activa **Césped húmedo**. Si deja de llover el pasto queda húmedo hasta que destildes esa opción. Para probar cómo cambian los piques, repetí un rasante desde el mismo punto con y sin lluvia. En las zonas que acumulan agua, la pelota rápida patina y la que rueda despacio se frena antes.

Cuando elegís **Tiro libre**, en Ajustes hay tres modalidades.

- **Ronda** aumenta la dificultad a lo largo de la serie.
- **Repetir posición** mantiene el punto de tiro, el viento, la mira, el efecto, la configuración de la barrera y el margen de error del arquero. En **Ajustes → Modalidad → Repetir posición** arrastrá la pelota en el mapa. También podés enfocar el mapa con Tab y usar las flechas para moverla medio metro por vez, o dos metros con Mayús. Elegí de cero a cinco defensores y ajustá el viento cruzado entre 6 m/s hacia la izquierda y 6 m/s hacia la derecha. El punto y las condiciones se guardan al editar el ejercicio. **Al azar** los restablece.

Para practicar, empezá a 22 m en el centro, sin viento ni barrera. Probá ambos pies. Después agregá tres defensores y usá **T** para buscar una trayectoria que los supere. La repetición guarda el vuelo de la pelota a 240 Hz y los contactos entre pasos. Al reproducirla, los sonidos de los impactos siguen la posición de la cámara. Avanzar por la barra en pausa permite revisar la jugada en silencio.

El juego calcula cuánto cielo HDRI se ve desde 289 puntos de la cancha bajo la cubierta. Dos capturas del estadio corrigen la perspectiva de los reflejos entre la cancha y el arco. La luz que llega desde los carteles cambia según el color de cada tramo. La red se deforma también entre los nudos y absorbe parte del giro del balón.
- **Precisión** suma 100 puntos extra si hacés un gol dentro de la diana dorada.

Con **Jugar con cámara**, dejá espacio libre a tu alrededor y ubicate a unos tres metros de la webcam, con los pies dentro del encuadre. Levantá las dos manos para empezar. Mové una mano para apuntar y hacé el gesto de patear sin pelota. La velocidad del pie controla la potencia. En **Ajustes** podés cambiar la sensibilidad, la dificultad y los tiros por ronda, o volver al teclado.

## Tenis POV

Elegí **04 · Tenis POV** en la biblioteca · [Descargá Tenis sin conexión](https://github.com/GatDeguin/Juegos/releases/download/tenis-red/Tenis-Offline.html) · [Compará la misma dejada antes y después](informes/tenis/20261221-1653/dejadas.md)

Para llegar a una **pelota corta**, calibrá de frente y dejá espacio para un paso. Acercate a la cámara apenas veas que el rival la deja corta. Mantené la posición y llevá la raqueta hacia la pelota antes del segundo pique. Con **Aro de ayuda** activado, el avatar frena cerca del pique previsto. Al volver a la posición de calibración, retrocede al fondo. También podés avanzar y retroceder con la rueda del mouse.

El saque ahora termina de armarse durante los 58 milisegundos posteriores al segundo gesto. La pelota y el encordado comparten el punto de contacto. La ayuda corrige la posición de la raqueta dentro del alcance del brazo. Al desactivarla también se ocultan los aros, los destellos y las estelas de golpe.

Pulsá **F** durante el punto para congelar la acción. Elegí teleobjetivo, lateral, tribuna, cámara alta o primera persona. Podés cambiar el jugador, enfocar la pelota o la red y ajustar el obturador. Probá 1/250 s para ver el movimiento o 1/2000 s para examinar el contacto. **Guardar foto** descarga un PNG sin indicadores, dianas ni vista de la webcam. Elegí **Full HD** o **QHD** para exportar a 1920 × 1080 o 2560 × 1440 independientemente del tamaño de la ventana. **Volver al juego** retoma ese instante.

La calidad media y alta incorpora reflejos del estadio y sombras de los focos. La primera carga y los cambios de iluminación pueden tardar mientras la GPU prepara los materiales. Las poses de los dedos se calculan a partir del agarre y del movimiento de la muñeca.

Empezá en **Práctica** con la ayuda activada. Hay cinco series de cuatro pelotas. Seguí el aro con la raqueta y esperá a que se ponga verde. La devolución es automática. La diana dorada cambia en cada serie y vale el doble. Para darle efecto liftado, mové la raqueta de abajo hacia arriba. Para cortar la pelota, hacé el gesto inverso.

| Cancha | Pique y movimiento |
| --- | --- |
| Cemento | Pique regular y frenadas cortas. Es una buena superficie para aprender. |
| Polvo de ladrillo | La pelota pierde más velocidad y salta más alto. Anticipá las frenadas porque el jugador se desliza. |
| Césped | Pique bajo y rápido. Prepará la raqueta antes y bajala para recibir. |

Para sacar, apuntá al círculo del cuadro opuesto. Hacé clic para lanzar y otra vez al llegar a la franja verde. También podés usar la barra espaciadora. Durante un intercambio, hacé clic justo antes del contacto para acelerar la devolución. J2 usa **Enter** para ambos gestos. **Esc** pausa la partida y **F** abre el modo foto. El aro de ayuda, la indicación del saque y las repeticiones pueden desactivarse desde el menú.

En **Hora del partido**, elegí **Dinámica** y **HDRI real** para ver cómo cambian el cielo, los reflejos y los focos de las tribunas durante el partido. La versión web carga los tres panoramas de 1K para la transición. Para un horario fijo usa 2K en calidad media y alta. Si el equipo pierde fluidez, elegí gráficos bajos o cielo procedural.

Para jugar con cámara, elegí **Activar cámara**, aceptá el permiso y pulsá **Jugar**. Parate a unos dos o tres metros y dejá que se vean los hombros y las manos. En parejas, J1 va a la izquierda y J2 a la derecha. Levantá la raqueta para lanzar la pelota y bajala rápido para sacar. Con ambas manos en alto podés pausar.

## Novedades de la versión 2.0

### Bolsa pesada en Pulso

Entrá en **Entrenamiento → Bolsa pesada** para practicar en el gimnasio del Club Pulso. Podés activar la webcam ahí mismo. El reloj de la pared acompaña la sesión y el ring queda reservado para los combates.

El saco simula 40 kg y responde al punto de contacto, la velocidad relativa y la rotación del torso. Probá un toque corto y luego un recto al centro. Para hacerlo girar, cruzá el puño por el costado. Cuando vuelva, podés frenarlo dejando el guante en su camino con la webcam. El apoyo no suma puntos.

- **Bolsa libre** te deja practicar sin límite. Alterná golpes y tanteá el alcance cuando la bolsa se aleja. Para ver el resumen, pausá y elegí terminar la práctica.
- **Precisión** te da 60 segundos a partir del primer golpe. Seguí la indicación de mano y pegale al aro encendido. El celeste está arriba y el dorado, abajo. Cada acierto cambia la consigna. Un error o una espera de más de 2,5 segundos corta la racha. El récord de la prueba completa se guarda en este navegador aparte de las peleas.

Con Boxeo 3D, calibrá en guardia, mantené los codos visibles y recogé cada puño antes de volver a golpear. Usá movimientos cortos y mantené distancia de la pantalla. Con teclado, **J** y **K** son golpes altos de izquierda y derecha. **N** y **M** son los bajos. En pantalla táctil, tocá la flecha y la mano correspondientes. La potencia se muestra en una escala de juego de 0 a 100.

### Combates en el ring de Pulso

En **Arcade** o **Campaña**, fijate dónde tiene los guantes tu rival. Si se cubre la cara, buscá las costillas con **N** o **M**. Cuando baje la guardia, cambiá de altura con **J** o **K**. Si se aleja, esperá a que entre. Los rivales recuerdan la mano y la altura que repetís, cambian de ángulo y acortan las series cuando se cansan.

Con la webcam, probá dos rectos cortos desde la misma guardia y variá el ángulo del segundo. Un guante absorbe el golpe, un contacto lateral gira la cabeza y un impacto al cuerpo flexiona el torso. En la vista de tribuna se ve mejor cómo recuperan el apoyo. [Ver los tres intercambios en cámara lenta](informes/pulso/20261221-rival/README.md).

### Boxeo 3D en Pulso

Entrá en **Webcam → Boxeo 3D** y activá la cámara. Quedate de frente, en guardia, con la cabeza, los hombros, los codos y los dos puños visibles. Incluí la cadera si tenés espacio. Cuando aparezca **Seguimiento 3D listo**, probá un recto por lado. Las dos barras de la vista previa indican cuánto avanza cada guante desde el hombro. El dorado indica una extensión alta. El acierto depende de dónde esté el rival y de su guardia.

Elegí **Jugar con cámara** y empezá en **Sparring**. Usá movimientos cortos y controlados, dejá espacio alrededor y mantené distancia de la pantalla. Si cambiás de lugar, usá **Recalibrar**. **Usar círculos** activa el modo clásico por zonas. Con **Apagar cámara** recuperás el control manual. [Ver una comparación de los mismos golpes](informes/pulso/20261221-alcance/README.md).

- **Ataque.** Tirá el recto por un hueco, hacé un arco hacia adentro para el gancho o subí el puño desde abajo para el uppercut. Recogé el brazo entre golpes. Importan el alcance, la velocidad, el ángulo y el movimiento de los hombros. Un guante quieto no vuelve a puntuar. Si tenés una estrella, la gastás al conectar un uppercut.
- **Defensa.** Poné un guante entre el golpe y la cara. Cerrá el codo para proteger las costillas. También podés desviar un golpe cruzando el antebrazo a tiempo. Si dejás el centro abierto, levantar los dos puños a los costados no te cubre.
- **Esquiva.** Cuando el rival lance el golpe, salí de la trayectoria. Mové la cabeza para el recto, flexioná las rodillas para pasar por debajo del gancho y desplazá el torso ante un golpe al cuerpo. Si te movés demasiado pronto, el rival todavía puede apuntarte. Después contraatacá por donde dejó un hueco.
- **Recuperación.** Si caés, enderezate y sostené ambos puños en guardia. Si se pierde el seguimiento de la cabeza o los hombros, el combate se detiene hasta que vuelvas al encuadre.

La webcam estima la profundidad y puede perder precisión si un brazo tapa al otro. Se procesa localmente. La repetición del último combate guarda posiciones normalizadas de los boxeadores en el navegador, sin fotos ni video. En los menús siguen los círculos. Para usar controles clásicos, elegí **Círculos** o desconectá la webcam.

**Pulso Boxing** tiene una escena por rival y un epílogo en el club. Las primeras tres peleas te dan más tiempo para responder. Cuando veas el arco dorado, aprovechá la apertura. Cada dos contragolpes sin recibir daño recuperás hasta 20 de energía. Cuando Inés levanta la toalla amarilla, soltá los controles para recuperar el aliento. En primera persona, la cámara acompaña la esquiva y los guantes de cuero reaccionan a tu guardia.

**Vector Zero** incluye el tren de evacuación, módulos de drones que se desprenden al caer, proyectiles luminosos y dos cristales turquesa por sector de la historia. Rompé uno o cubrite en los últimos 440 milisegundos de un ataque para cargar el enlace. Al acertar a un dron, el enlace retrasa 2,25 segundos la amenaza más urgente y le quita un punto de resistencia si tiene más de uno. El prisma dorado suma tres segundos y retrasa a los drones activos.

**Vuelo Salvaje** empieza con aves más fáciles de encuadrar. Mantené el ave en la mira hasta que el anillo se vuelva dorado y marcala para sumar 65 puntos extra. Los vuelos cambian con las ráfagas. Las aspas, la lluvia, la aurora y los bancos de niebla acompañan el viaje. En el historial o en **Historia y cámara**, abrí el **Cuaderno de campo** para ver o descargar la mejor foto de cada paisaje. La colección usa el enfoque y la racha de aciertos para elegir qué foto conservar. Guarda hasta diez imágenes JPEG de la escena de juego en tu navegador. La webcam queda fuera de esas capturas.

## Historia y guardado

La opción **Historia** reúne las campañas de Pulso Boxing, Vector Zero y Vuelo Salvaje. Las estrellas son desafíos opcionales. No bloquean el avance. Los otros modos siguen disponibles para practicar.

Hay 41 escenas animadas, 84 intervenciones y 15 consejos de partida con siete voces sintéticas en español. El texto sigue el idioma elegido en el juego. Las escenas se reproducen completas. **Esc** pausa y reanuda la imagen y el audio. Si cerrás una escena y volvés a esa etapa, la escena comienza de nuevo. Al terminar, queda guardada. El volumen de las voces se puede bajar a cero sin acortar las escenas.

Entrá en **Ajustes** u **Opciones** y elegí **Historia y cámara** para regular las voces, los subtítulos, la estabilidad y el paralaje, activar desafíos y configurar la vista. En Pulso podés elegir primera persona incluso sin webcam. Para pausar una partida con gestos, mantené ambas palmas abiertas y altas aproximadamente un segundo y medio.

Podés desactivar los consejos en vivo y los efectos de cine por separado. En Vector Zero y Vuelo Salvaje podés elegir la mano izquierda, la derecha o la selección automática. Los tres juegos estabilizan la posición de la palma sin deformar la pinza. Si el equipo pierde fluidez, probá bajar la calidad gráfica. El nivel bajo desactiva el procesamiento de imagen y las sombras dinámicas.

**Reiniciar progreso** requiere confirmar **Borrar todo el progreso**. Solo afecta al juego abierto. Borra la campaña, estrellas, récords, desbloqueos y las fotos del cuaderno de ese juego. Conserva ajustes y calibración. **Restaurar estos ajustes** restablece únicamente el panel de historia y cámara.

Los datos se guardan en el navegador. Una partida local y una de GitHub Pages usan almacenamientos distintos. Conservá el navegador, la dirección y, en archivos locales, la ruta para retomar partidas anteriores.

## Sin conexión

Extraé el paquete completo o compilá la colección y abrí **Jugar.html**. Mantené los juegos en la misma carpeta que el menú. También podés abrir **Liza-Offline.html**, **FILO-Offline.html**, **Desnivel-Offline.html** o el HTML de otro juego directamente. El [ZIP de la edición 4.1.0](https://github.com/GatDeguin/Juegos/releases/download/v4.1.0/Juegos-4.1.0-Offline.zip) incluye los nueve juegos publicados hasta FILO. La voz del árbitro de tenis usa la síntesis de voz del navegador y puede requerir una voz en español instalada en el equipo. Algunos navegadores limitan el permiso de cámara al abrir archivos locales. En ese caso usá la versión HTTPS.

## Cámara y privacidad

El navegador solicita solo video. Los cálculos de manos, rostro y postura se ejecutan en tu dispositivo. La edición web descarga los modelos de este mismo sitio al activar el seguimiento. Los juegos no envían los fotogramas ni piden acceso al micrófono. Tenis POV estima la postura de hasta dos personas y sigue sus muñecas. Tiro Libre sigue la postura de una persona, incluidas manos y piernas. Golf Serrano sigue el cuerpo y el movimiento de las manos durante el swing. Solo pide permiso al elegir **Jugar con cámara**. Feria Nocturna reconoce una mano y Esgrima combina postura y seguimiento de la mano armada. Los tres primeros juegos estiman 21 puntos por mano, postura de los dedos, hombros, ojos e inclinación. Una webcam común estima la profundidad a partir de una imagen plana. Las oclusiones, la distancia y la iluminación pueden afectar la precisión.

## Expresiones faciales

Pulso, Liza, Pique, Tercer Toque, Golf, Tenis, Tiro Libre y La Última Ronda usan movimientos derivados de [Google GNM Head OpenXR 4.0](https://huggingface.co/google/gnm-v4/tree/main/v4_0). Cada juego combina los gestos que necesita con la animación de sus propios personajes. La transferencia trabaja sobre las mallas en reposo y respeta la dirección de la cara y la distancia entre ojos. Los juegos usan datos precalculados y funcionan sin descargar el modelo ni enviar imágenes. La atribución está en [gnm.txt](docs/licencias/gnm.txt).

Para explorar los gestos, abrí [GNM-Expresiones.blend](arte/GNM-Expresiones.blend), seleccioná la cabeza y mové de a uno los controles de forma en las propiedades de la malla. Los primeros cinco después de Base corresponden a parpadeo, respiración, concentración, esfuerzo y sonrisa. Les siguen los 68 controles originales. Es una malla de referencia con UV y sin textura de piel.

La compilación usa `src/gnm/campo.js`. Para regenerarlo, colocá el archivo oficial `gnm_openxr_head.npz` de la carpeta `v4_0` en un directorio local y ejecutá `python tools/gnm-expresiones.py directorio` con NumPy. El programa verifica el SHA-256. Con Blender podés regenerar también la malla mediante `blender -b --factory-startup --python-exit-code 1 -P tools/gnm-expresiones.py -- directorio arte/GNM-Expresiones.blend`. Guardá tus ediciones en otro archivo antes de reemplazarla. Probá la transferencia con `node tools/test-gnm.mjs`.

## Comparar gráficos

Ejecutá `node tools/partidas-graficas.mjs qa/capturas/antes` con los HTML portátiles originales y repetí con `qa/capturas/despues` tras compilar los cambios. Usá la misma pantalla y GPU. Chrome registra dos imágenes por juego y una muestra corta de cuadros del navegador. Las partidas son independientes y pueden diferir en pose, clima y encuadre. La variante `node tools/partidas-graficas.mjs qa/capturas/web all web` sirve los recursos de `docs/` dentro de Playwright y comprueba también los datos faciales sin modificar los HTML.

Para armar el comparador ejecutá `node tools/comparar-graficos.mjs qa/capturas`. La muestra facial se genera con `blender -b arte/GNM-Expresiones.blend -P tools/gnm-muestra.py -- directorio qa/detalle` usando el directorio del modelo. Abrí `qa/detalle/index.html` y usá las flechas para recorrer las partidas.

## Compilar y verificar

Con Node.js 24, ejecutá `npm ci` y `npm run build`. El sitio está en `docs/` y los HTML autónomos del menú y los juegos quedan en la raíz. `npm run web` actualiza solo el sitio. GitHub Pages sirve la carpeta `docs/` de la rama `main`.

La compilación general arma Pique, La Última Ronda y Polvareda desde sus fuentes. Para Chuza y Tercer Toque usa los HTML autónomos de `docs/` y ajusta el enlace de vuelta al menú portátil. Si modificás las fuentes de uno de estos dos juegos, ejecutá `npm install` y `npm run build` en `src/chuza/` o `src/tercer-toque/` antes de compilar la colección desde la raíz.

`node tools/liza.mjs` recompila las dos ediciones de Liza desde `src/liza/`. La web carga el detector de manos y rostro desde el sitio al elegir **Tu mano**. La edición portátil lo lleva incorporado. Para probar la entrada al torneo y el regreso a la biblioteca, ejecutá `npm test` con `ONLY=li`. Agregá `OFFLINE=1` para probar sin red y `LIZA_CAMERA=1` para verificar el inicio y el cierre del seguimiento con video simulado.

`node tools/desnivel.mjs` recompila Desnivel y el menú portátil. `node tools/test-desnivel.mjs` prueba las dos rutas, la física, los gestos, la repetición y las ediciones web y sin conexión con video simulado. Agregá `--physics` para ejecutar solo la simulación y las pruebas de gestos. El código y las [fuentes del arte](src/desnivel/Arte.md) están en `src/desnivel/`.

`Feria_Nocturna.html` y `src/base/esgrima.html` conservan las entregas originales. `tools/feria-esgrima.mjs` genera las versiones para el sitio y los HTML autónomos. Feria incorpora Archivo y Rye y usa el detector local de manos. `tools/esgrima.mjs` integra los controles de `src/esgrima-control.mjs` con el brazo, la guarda y la hoja flexible. La versión web de Esgrima comparte los modelos de mano y postura con los demás juegos y conserva su propia versión de WebAssembly. `esgrima.html` en la raíz y `Esgrima-Offline.html` son idénticos.

La exportación original de Golf Serrano se conserva en `src/base/golf.html`. `src/golf-camera.mjs` procesa los cuadros de MediaPipe y `src/golf-pose.mjs` reconoce la postura, los gestos y el swing. `src/golf-club.mjs` construye las cabezas de los palos y ajusta la inclinación de la cara. Las canchas, los avatares, la física, la luz y los turnos están en `src/golf/` y `tools/golf-plus.mjs` los suma al compilar. `tools/golf-avatar.mjs` conecta el seguimiento con las articulaciones y el golpe. `tools/golf.mjs` genera `docs/Golf.html` y extrae los recursos de seguimiento en `docs/golf/` para descargarlos solo al jugar con cámara. Los archivos locales `Golf.html` y `Golf-Offline.html` son idénticos y llevan los recursos incorporados. La portada `docs/gf.jpg` es una captura del juego.

`tenis-pov.html` y `tiro-libre.html` en la raíz son las fuentes editables de Tenis POV y Tiro Libre. `tools/deportes.mjs` empaqueta Three.js r160, las fuentes y el detector local de postura para ambos. `tools/tenis.mjs` y `tools/tiro-libre.mjs` incorporan los recursos de cada estadio. Se generan `docs/Tenis.html` y `docs/tiro-libre.html` para la web, además de `Tenis-Offline.html` y `Tiro-Libre-Offline.html` para abrir como archivo.

`src/tiro-personas.js` adapta el esqueleto y el vestuario de los futbolistas. `src/tiro-estadio.js` genera las tribunas. `src/tiro-luz.js` analiza el cielo HDRI y prepara dos mapas de iluminación del estadio, uno cerca del tiro y otro en el arco. Los armónicos esféricos aproximan la luz difusa del cielo y el césped. La calidad alta usa cielos de 2K. Si se modifican las mallas de origen en Tenis, `node tools/tiro-atletas.mjs` regenera `src/tiro-atletas.js` antes de compilar.

`npm test` inicia un servidor local, abre Chrome con Playwright y comprueba menú, voces, pausa, interrupción de escenas, guardado, controles y reinicio. Las capturas se escriben en `qa/`. Para incluir la prueba de cámara, definí `CAM_FIXTURE` con la ruta de una imagen PNG de prueba de 16 por 9 que muestre rostro, hombros y las dos palmas. Usá `OFFLINE=1` para probar los HTML portátiles o `TEST_URL` para probar otra publicación.

Usá `ONLY=arcade` para comprobar las ocho casetas de Feria Nocturna y un asalto de Esgrima. También se pueden probar por separado con `ONLY=fe` y `ONLY=es`. Agregá `ARCADE_CAMERA=1` para probar el inicio y cierre del seguimiento con video simulado y `OFFLINE=1` para probar sin red. En Esgrima se comprueban las seis componentes del movimiento para diestros y zurdos, la alineación del botón con la punta física y la recuperación del seguimiento a 12, 24, 30 y 60 cuadros por segundo.

Después de compilar, ejecutá `node tools/test-menu.mjs` para verificar sin red los enlaces de la biblioteca, las tres vistas, los tamaños de pantalla, las preferencias y la navegación con teclado, tacto y mando simulado.

Con `node tools/test-polvareda.mjs` probás las dos versiones de Polvareda sin conexión. La prueba abre la guía, verifica la cámara con video simulado, arranca una carrera, acelera, pausa y vuelve a la biblioteca.

Para probar el menú y Golf usá `ONLY=gf`. Se verifican 805 posturas del avatar con cinco tipos de palo, la orientación y el contacto de los once palos en tres direcciones, 96 secuencias de swing y putt, los controles manuales, una partida de dos personas con cambio de turno y la navegación. Agregá `GOLF_CAMERA=1` para probar MediaPipe con video simulado, la pérdida y recuperación del seguimiento, el impacto único, los controles táctiles y el reintento tras un permiso denegado. Podés combinar estas opciones con `OFFLINE=1`. Después de compilar la edición local, ejecutá `node tools/test-golf-vision.mjs` para pasar una animación 3D del golfista por el modelo de MediaPipe incluido en el juego. Estas pruebas funcionan sin abrir una cámara física.

`node tools/test-tiro-partido.mjs` juega una copa completa en Chrome con dos perfiles y verifica los siete tipos de jugada, los turnos, los pases, la revancha y el relevo con seis perfiles y puntos de pose sintéticos. Ejecutalo después de compilar la web.

Para probar el menú y Tiro Libre usá `ONLY=tl`. Se comprueban los tres cielos HDRI, la iluminación del área, la lluvia, la cámara orbital, el obturador, las cuatro técnicas de remate, los perfiles de izquierda y derecha, el mapa de práctica, la puntería con puntero, la repetición manual, las ayudas, las modalidades, las siete cámaras, la descarga de fotos, la potencia, una ronda de tres tiros y el reinicio. Con `CAM_FIXTURE` también se prueba la detección de postura y el apagado de la cámara al volver al teclado. `node tools/test-tiro-fisica.mjs` verifica la coincidencia entre la guía y el vuelo en seco y en húmedo, las ráfagas, la visibilidad del arquero, el efecto, los piques, las atajadas, los roces con los dedos en movimiento, la resistencia del agua, los postes, la deformación de la red, sus anclajes y la línea de gol sin depender del navegador. También prueba 216 combinaciones de técnica, carga, masa y presión, y controla el paso del deslizamiento a la rodadura a 120, 240 y 480 Hz.

El modelo físico usa el tamaño y la masa de la [Regla 2 de IFAB](https://www.theifab.com/laws/latest/the-ball/). Para calcular la salida se tomó como referencia la [mecánica del remate de empeine](https://pmc.ncbi.nlm.nih.gov/articles/PMC3786235/) y para la resistencia del aire, las [mediciones en túnel de viento](https://pmc.ncbi.nlm.nih.gov/articles/PMC3657093/). Los coeficientes de contacto, presión y césped son aproximaciones de juego.

`node tools/test-tiro-luz.mjs` compara la dirección solar y la irradiancia de cada cielo HDRI en 1K y 2K con y sin lluvia.

`node tools/test-tiro-realismo.mjs` contrasta la superficie del botín con la pelota deformada en 216 tiros con los dos pies y mide el apoyo de los tapones. Verifica el encuadre de prensa, la pausa inmediata al buscar un evento y la continuidad de la pelota, la red y la exposición. También compara la compresión en cuatro frecuencias de simulación, la máscara de sombra de la red y el encuadre en nueve posiciones y cinco cámaras con ambos perfiles. Comprueba otros 144 encuadres de Cabecera y Barrera en el golpe y el salto, en horizontal y vertical. Genera `qa/tiro-realismo/mediciones.json`.

Para verificar solo el menú y los cuatro modos de Tenis POV, usá `ONLY=te` al ejecutar las pruebas. La prueba de agarre recorre 484 posturas entre derecha, revés y saque. Comprueba ambas manos dominantes, la alineación con la raqueta y la continuidad del giro en la vista del jugador y en la externa. Sumá `TENIS_QA=1` para comparar botes, trayectorias y cielos con capturas. En otra ejecución, `ONLY=te` y `TENIS_SIM=1` simulan dos sesiones de práctica y un partido. El paso de la pelota es de 1/240 s. Las superficies y el rebote de luz se modelan con aproximaciones para jugar en el navegador.

Con la edición web compilada, `node tools/test-tenis-realismo.mjs` comprueba 18 saques, golpes durante el intercambio, apoyo del calzado, el programa de sombras y la exportación PNG. Deja las mediciones y las tomas de inspección en `qa/tenis-realismo/`.

Los tres primeros juegos eran archivos HTML con el motor ya empaquetado. Las bases editables se conservan en `src/base/`. El módulo compartido está en `src/story.js`, `src/scene.js` y `src/vision/`. La compilación usa las tomas incluidas en `src/voces/`. El generador opcional `tools/doblaje.py` requiere el entorno local de Supertonic y los pesos de voz del proyecto Laser.

Los tres modelos nuevos se hicieron en Blender 5.3.0. Las escenas editables y sus exportaciones GLB están en `src/props/`. Para regenerarlas, ejecutá `blender --background --factory-startup --python-exit-code 1 --python tools/props.py`. El script vuelve a importar las mallas y verifica nombres, coordenadas y presupuestos de triángulos. Las articulaciones, la iluminación, las partículas y las reacciones a eventos se calculan en el navegador. Los GLB ya vienen incluidos para compilar sin Blender.

Con el sitio compilado, `node tools/test-fx.mjs` verifica las tomas de audio y las recompensas, recorre las escenas posteriores a la introducción de forma acelerada, prueba el álbum y registra capturas y una muestra breve de rendimiento. Las pruebas de introducción y de cámara están en `npm test`.

`node tools/test-hands.mjs` genera un recorrido sintético con temblor y desplazamiento rápido. Verifica la estabilidad, la distancia de la pinza y el reinicio del filtro cuando se recupera la señal.

Para compilar solo FILO usá `node tools/filo.mjs`. Ejecutá `node tools/test-filo.mjs` para recorrer las pistas y probar la interfaz en Chrome. Con `OFFLINE=1` se prueba el HTML autónomo. Con `CAM_FIXTURE` podés indicar una imagen de cuerpo entero para simular el video de calibración.

Para compilar las dos ediciones autónomas de Nácar, ejecutá `node tools/nacar.mjs`. Probá la partida y la cámara simulada con `node tools/test-nacar.mjs`. Agregá `--web` para probar el HTML de `docs/` o `--quick` para omitir las dos partidas en tiempo real.

## Créditos

Nácar usa [Three.js](docs/licencias/three.txt), [MediaPipe Tasks Vision y Face Landmarker](docs/licencias/Apache-2.0.txt) y [Archivo](docs/licencias/archivo.txt). La portada se generó con ImageGen. El arrecife, los animales y los guantes se modelan en el navegador y los efectos de sonido se sintetizan con Web Audio.

Polvareda incluye los modelos y circuitos del juego original, Three.js, MediaPipe y las fuentes Saira Extra Condensed y Saira Semi Condensed. [Créditos de Polvareda](docs/licencias/polvareda.txt).

Liza usa cuerpos de MakeHuman, escenarios de Poly Haven, Three.js r170, MediaPipe Tasks Vision y las fuentes Grenze y Grenze Gotisch. [Créditos de Liza](docs/licencias/liza.txt).

Feria Nocturna usa las tipografías [Rye](docs/licencias/rye.txt) y [Archivo](docs/licencias/archivo.txt) distribuidas por Fontsource.

Golf Serrano incluye Three.js r187 y MediaPipe Pose. Las bibliotecas y los modelos de seguimiento provienen del archivo original de Golf.

Tenis POV y Tiro Libre comparten mallas de MakeHuman, texturas y cielos HDRI de [Poly Haven](https://polyhaven.com/). Ver [recursos de los estadios](docs/licencias/tenis.txt).

Los modelos y la lógica de seguimiento adaptan el trabajo de [ORUN](https://github.com/GatDeguin/Laser). El render usa Three.js. Los otros siete juegos usan MediaPipe Tasks Vision para el seguimiento. El doblaje se generó con voces predefinidas de [Supertonic 3](https://huggingface.co/Supertone/supertonic-3). Las carátulas son capturas de los juegos. Ver [licencias](docs/licencias/) y los créditos de cada título.
