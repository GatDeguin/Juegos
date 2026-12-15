# Juegos · Arcade en casa

[Elegí un juego](https://gatdeguin.github.io/Juegos/) en Chrome o Edge con aceleración gráfica. Podés empezar sin cámara. Si preferís jugar de pie frente al televisor, activá **Webcam** desde el menú de cada juego, aceptá el permiso y seguí la calibración. Usá la pantalla completa o duplicá la pantalla en el televisor.

| Juego | Historia | Controles |
| --- | --- | --- |
| [Pulso Boxing](https://gatdeguin.github.io/Juegos/Pulso.html) | Vega e Inés intentan salvar el gimnasio del barrio. Hay 18 rivales en tres circuitos. | J y K para golpes altos, N y M para bajos, flechas para esquivar o cubrirte, espacio para el especial. Con webcam, alcanzá los círculos y volvé al centro entre gestos. |
| [Vector Zero](https://gatdeguin.github.io/Juegos/VectorZero-Webcam.html) | Mara y Riel deben liberar un tren de evacuación a lo largo de diez misiones y treinta sectores. | Mové la mira, hacé clic o juntá índice y pulgar. Espacio o puño para cubrirte y recargar. Protegé a los robots con cruz. |
| [Vuelo Salvaje](https://gatdeguin.github.io/Juegos/Vuelo-Salvaje-Webcam.html) | Alma, Tomi y Chispa reconstruyen una ruta migratoria en 40 rondas y diez paisajes. | Marcá las aves con el mouse, tocá la pantalla o seguí el vuelo con la palma. Podés activar la pinza en el menú de cámara. |

## Novedades de la versión 2.0

**Pulso Boxing** tiene una escena por rival y un epílogo en el club. Las primeras tres peleas te dan más tiempo para responder. Cuando veas el arco dorado, aprovechá la apertura. Cada dos contragolpes sin recibir daño recuperás hasta 20 de energía. Cuando Inés levanta la toalla amarilla, soltá los controles para recuperar el aliento. En primera persona, la cámara acompaña la esquiva y los guantes de cuero reaccionan a tu guardia.

**Vector Zero** incluye el tren de evacuación, módulos de drones que se desprenden al caer, proyectiles luminosos y dos cristales turquesa por sector de la historia. Rompé uno o cubrite en los últimos 440 milisegundos de un ataque para cargar el enlace. Al acertar a un dron, el enlace retrasa 2,25 segundos la amenaza más urgente y le quita un punto de resistencia si tiene más de uno. El prisma dorado suma tres segundos y retrasa a los drones activos.

**Vuelo Salvaje** empieza con aves más fáciles de encuadrar. Mantené el ave en la mira hasta que el anillo se vuelva dorado y marcala para sumar 65 puntos extra. Los vuelos cambian con las ráfagas. Las aspas, la lluvia, la aurora y los bancos de niebla acompañan el viaje. En el historial o en **Historia y cámara**, abrí el **Cuaderno de campo** para ver o descargar la mejor foto de cada paisaje. La colección usa el enfoque y la racha de aciertos para elegir qué foto conservar. Guarda hasta diez imágenes JPEG de la escena de juego en tu navegador. La webcam queda fuera de esas capturas.

## Historia y guardado

La opción **Historia** reúne la campaña de cada juego. Las estrellas son desafíos opcionales. No bloquean el avance. Los otros modos siguen disponibles para practicar.

Hay 41 escenas animadas, 84 intervenciones y 15 consejos de partida con siete voces sintéticas en español. El texto sigue el idioma elegido en el juego. Las escenas se reproducen completas. **Esc** pausa y reanuda la imagen y el audio. Si cerrás una escena y volvés a esa etapa, la escena comienza de nuevo. Al terminar, queda guardada. El volumen de las voces se puede bajar a cero sin acortar las escenas.

Entrá en **Ajustes** u **Opciones** y elegí **Historia y cámara** para regular las voces, los subtítulos, la estabilidad y el paralaje, activar desafíos y configurar la vista. En Pulso podés elegir primera persona incluso sin webcam. Para pausar una partida con gestos, mantené ambas palmas abiertas y altas aproximadamente un segundo y medio.

Podés desactivar los consejos en vivo y los efectos de cine por separado. En Vector Zero y Vuelo Salvaje podés elegir la mano izquierda, la derecha o la selección automática. Los tres juegos estabilizan la posición de la palma sin deformar la pinza. Si el equipo pierde fluidez, probá bajar la calidad gráfica. El nivel bajo desactiva el procesamiento de imagen y las sombras dinámicas.

**Reiniciar progreso** requiere confirmar **Borrar todo el progreso**. Solo afecta al juego abierto. Borra la campaña, estrellas, récords, desbloqueos y las fotos del cuaderno de ese juego. Conserva ajustes y calibración. **Restaurar estos ajustes** restablece únicamente el panel de historia y cámara.

Los datos se guardan en el navegador. Una partida local y una de GitHub Pages usan almacenamientos distintos. Conservá el navegador, la dirección y, en archivos locales, la ruta para retomar partidas anteriores.

## Sin conexión

Descargá el ZIP desde [Versiones](https://github.com/GatDeguin/Juegos/releases), extraelo y abrí **Jugar.html**. También podés abrir cada HTML individual. Los modelos y el audio están incluidos. Algunos navegadores limitan el permiso de cámara al abrir archivos locales. En ese caso usá la versión HTTPS.

## Cámara y privacidad

El navegador solicita solo video. Los cálculos de manos, rostro y postura se ejecutan en tu dispositivo. La edición web descarga los modelos de este mismo sitio al activar el seguimiento. El juego no envía los fotogramas ni pide acceso al micrófono. Se estiman 21 puntos por mano, postura de los dedos, hombros, ojos e inclinación. Una webcam común estima la profundidad a partir de una imagen plana. Las oclusiones, la distancia y la iluminación pueden afectar la precisión. Cuando usás una sola mano, mantenela dentro del encuadre.

## Compilar y verificar

Con Node.js 24, ejecutá `npm ci` y `npm run build`. El sitio está en `docs/` y los cuatro HTML autónomos quedan en la raíz. `npm run web` actualiza solo el sitio. GitHub Pages sirve la carpeta `docs/` de la rama `main`.

`npm test` inicia un servidor local, abre Chrome con Playwright y comprueba menú, voces, pausa, interrupción de escenas, guardado, controles y reinicio. Las capturas se escriben en `qa/`. Para incluir la prueba de cámara, definí `CAM_FIXTURE` con la ruta de una imagen PNG de prueba de 16 por 9 que muestre rostro, hombros y las dos palmas. Usá `OFFLINE=1` para probar los HTML portátiles o `TEST_URL` para probar otra publicación.

Los originales eran tres archivos HTML con el motor ya empaquetado. Las bases editables se conservan en `src/base/`. El módulo compartido está en `src/story.js`, `src/scene.js` y `src/vision/`. La compilación usa las tomas incluidas en `src/voces/`. El generador opcional `tools/doblaje.py` requiere el entorno local de Supertonic y los pesos de voz del proyecto Laser.

Los tres modelos nuevos se hicieron en Blender 5.3.0. Las escenas editables y sus exportaciones GLB están en `src/props/`. Para regenerarlas, ejecutá `blender --background --factory-startup --python-exit-code 1 --python tools/props.py`. El script vuelve a importar las mallas y verifica nombres, coordenadas y presupuestos de triángulos. Las articulaciones, la iluminación, las partículas y las reacciones a eventos se calculan en el navegador. Los GLB ya vienen incluidos para compilar sin Blender.

Con el sitio compilado, `node tools/test-fx.mjs` verifica las tomas de audio y las recompensas, recorre las escenas posteriores a la introducción de forma acelerada, prueba el álbum y registra capturas y una muestra breve de rendimiento. Las pruebas de introducción y de cámara están en `npm test`.

`node tools/test-hands.mjs` genera un recorrido sintético con temblor y desplazamiento rápido. Verifica la estabilidad, la distancia de la pinza y el reinicio del filtro cuando se recupera la señal.

## Créditos

Los modelos y la lógica de seguimiento adaptan el trabajo de [ORUN](https://github.com/GatDeguin/Laser). El render usa Three.js. El seguimiento usa MediaPipe Tasks Vision. El doblaje se generó con voces predefinidas de [Supertonic 3](https://huggingface.co/Supertone/supertonic-3). Las carátulas son capturas de los juegos. Ver [licencias](docs/licencias/) y los créditos de cada título.
