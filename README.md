# Juegos · Arcade en casa

[Elegí un juego](https://gatdeguin.github.io/Juegos/) en Chrome o Edge con aceleración gráfica. Podés empezar sin cámara. Si preferís jugar de pie frente al televisor, activá **Webcam** desde el menú de cada juego, aceptá el permiso y seguí la calibración. Usá la pantalla completa o duplicá la pantalla en el televisor.

| Juego | Historia | Controles |
| --- | --- | --- |
| [Pulso Boxing](https://gatdeguin.github.io/Juegos/Pulso.html) | Vega e Inés intentan salvar el gimnasio del barrio. Hay 18 rivales en tres circuitos. | J y K para golpes altos, N y M para bajos, flechas para esquivar o cubrirte, espacio para el especial. Con webcam, alcanzá los círculos y volvé al centro entre gestos. |
| [Vector Zero](https://gatdeguin.github.io/Juegos/VectorZero-Webcam.html) | Mara y Riel deben liberar un tren de evacuación a lo largo de diez misiones y treinta sectores. | Mové la mira, hacé clic o juntá índice y pulgar. Espacio o puño para cubrirte y recargar. Protegé a los robots con cruz. |
| [Vuelo Salvaje](https://gatdeguin.github.io/Juegos/Vuelo-Salvaje-Webcam.html) | Alma, Tomi y Chispa reconstruyen una ruta migratoria en 40 rondas y diez paisajes. | Marcá las aves con el mouse, tocá la pantalla o seguí el vuelo con la palma. Podés activar la pinza en el menú de cámara. |

En Pulso, cuando Inés levanta la toalla amarilla, dejá de pulsar los controles para recuperar energía más rápido. En Vector Zero, romper un prisma añade tres segundos y retrasa a los drones activos. En Vuelo Salvaje, el viento cambia con el paisaje. El ajuste de movimiento reducido quita las ráfagas adicionales.

## Historia y guardado

La opción **Historia** reúne la campaña de cada juego. Las estrellas son desafíos opcionales. No bloquean el avance. Los otros modos siguen disponibles para practicar.

Hay 30 escenas animadas y 62 intervenciones con siete voces sintéticas en español. El texto sigue el idioma elegido en el juego. Las escenas se reproducen completas. **Esc** pausa y reanuda la imagen y el audio. Si cerrás una escena y volvés a esa etapa, la escena comienza de nuevo. Al terminar, queda guardada. El volumen de las voces se puede bajar a cero sin acortar las escenas.

Entrá en **Ajustes** u **Opciones** y elegí **Historia y cámara** para regular las voces, los subtítulos, la estabilidad y el paralaje, activar desafíos y configurar la vista. En Pulso podés elegir primera persona incluso sin webcam. Para pausar una partida con gestos, mantené ambas palmas abiertas y altas aproximadamente un segundo y medio.

**Reiniciar progreso** requiere confirmar **Borrar todo el progreso**. Solo afecta al juego abierto. Borra la campaña, estrellas, récords y desbloqueos, pero conserva ajustes y calibración. **Restaurar estos ajustes** restablece únicamente el panel de historia y cámara.

Los datos se guardan en el navegador. Una partida local y una de GitHub Pages usan almacenamientos distintos. Conservá el navegador, la dirección y, en archivos locales, la ruta para retomar partidas anteriores.

## Sin conexión

Descargá el ZIP desde [Versiones](https://github.com/GatDeguin/Juegos/releases), extraelo y abrí **Jugar.html**. También podés abrir cada HTML individual. Los modelos y el audio están incluidos. Algunos navegadores limitan el permiso de cámara al abrir archivos locales. En ese caso usá la versión HTTPS.

## Cámara y privacidad

El navegador solicita solo video. Los cálculos de manos, rostro y postura se ejecutan en tu dispositivo. La edición web descarga los modelos de este mismo sitio al activar el seguimiento. El juego no envía los fotogramas ni pide acceso al micrófono. Se estiman 21 puntos por mano, postura de los dedos, hombros, ojos e inclinación. Una webcam común estima la profundidad a partir de una imagen plana. Las oclusiones, la distancia y la iluminación pueden afectar la precisión. Cuando usás una sola mano, mantenela dentro del encuadre.

## Compilar y verificar

Con Node.js 24, ejecutá `npm ci` y `npm run build`. El sitio está en `docs/` y los cuatro HTML autónomos quedan en la raíz. `npm run web` actualiza solo el sitio. GitHub Pages sirve la carpeta `docs/` de la rama `main`.

`npm test` inicia un servidor local, abre Chrome con Playwright y comprueba menú, voces, pausa, interrupción de escenas, guardado, controles y reinicio. Las capturas se escriben en `qa/`. Para incluir la prueba de cámara, definí `CAM_FIXTURE` con la ruta de una imagen PNG de prueba de 16 por 9 que muestre rostro, hombros y las dos palmas. Usá `OFFLINE=1` para probar los HTML portátiles o `TEST_URL` para probar otra publicación.

Los originales eran tres archivos HTML con el motor ya empaquetado. Las bases editables se conservan en `src/base/`. El módulo compartido está en `src/story.js`, `src/scene.js` y `src/vision/`. La compilación usa las tomas incluidas en `src/voces/`. El generador opcional `tools/doblaje.py` requiere el entorno local de Supertonic y los pesos de voz del proyecto Laser.

## Créditos

Los modelos y la lógica de seguimiento adaptan el trabajo de [ORUN](https://github.com/GatDeguin/Laser). El render usa Three.js. El seguimiento usa MediaPipe Tasks Vision. El doblaje se generó con voces predefinidas de [Supertonic 3](https://huggingface.co/Supertone/supertonic-3). Las carátulas son capturas de los juegos. Ver [licencias](docs/licencias/) y los créditos de cada título.
