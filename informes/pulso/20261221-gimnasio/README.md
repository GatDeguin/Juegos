# Pulso Boxing · Gimnasio del Club Pulso

21 de diciembre de 2026 · Versión anterior `4eea468`

**Entrenamiento → Bolsa pesada** abre la sala de entrenamiento del club. El saco cuelga de una viga en el piso de goma. El gimnasio tiene ventanales, bancos, pesas, guantes, sogas y casilleros. El reloj de pared cuenta el tiempo en Bolsa libre y muestra cuánto queda en Precisión. La música de práctica y los sonidos del saco se reproducen sin la ovación del estadio.

## Comprobaciones

- `node tools/build.mjs --pulso` genera las versiones web y autónoma.
- `node tools/test-pulso-gym.mjs` recorre en Chrome el menú del saco, la práctica libre, el impacto, la pausa, el resumen, el desafío y la vista lateral. Comprueba que la sala esté visible y que queden ocultos la arena, el rival y los flashes del público. Después regresa al menú, compara las luces originales y entra en sparring para verificar que reaparezcan el rival y el ring. La prueba adelanta el reloj para recorrer la pantalla final.
- `node tools/test-bolsa.mjs`, `node tools/test-boxeo.mjs` y `node tools/test-hands.mjs` verifican la física, los controles, las repeticiones y el filtrado de seguimiento.
- En Chrome con emulación táctil se registraron cuatro impactos con cuatro toques. Se revisaron las vistas vertical y apaisada. Con video simulado se verificó la calibración de MediaPipe. Un recto inyectado en las coordenadas normalizadas produjo un solo contacto, incluso después de perder y recuperar la imagen. No se probó una webcam física.
- El ZIP actualizado pasó la prueba de integridad. Solo cambió `Pulso.html` respecto de la descarga anterior.

## Capturas en Chrome

![Bolsa libre en el gimnasio](bolsa-libre.jpg)

![Precisión en tercera persona](precision.jpg)

![Regreso al ring para sparring](sparring.jpg)

[Ver la captura táctil vertical](movil.jpg)
