# BRAVA · Caídas al agua

[Jugar](https://gatdeguin.github.io/Juegos/Brava.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Iluminación del tubo](RSI12.md) · [Física del agua](AGUA.md)

Para ver una caída enseguida, entrá con teclado y mantené **←** hasta perder la ola. Para verla dentro del tubo, empezá otra ola y quedate de pie sin girar. Si querés probar la recepción dura, soltá la flexión al despegar en la rampa y mantenete erguido al volver al agua.

Durante los 2,2 segundos de la caída, pulsá **C** o tocá el botón de cámara. Con la webcam individual también podés levantar la mano libre. **Omitir** y **Esc** llevan al resultado.

| Tercera persona | POV |
| --- | --- |
| ![El surfista pierde el apoyo](caidas/salida-persona.jpg) | ![Las manos se adelantan](caidas/salida-pov.jpg) |
| ![Tabla y surfista bajo la ola](caidas/inmersion-persona.jpg) | ![Vista hacia la superficie](caidas/inmersion-pov.jpg) |

**Ver caída** recupera el segundo y medio previo al fallo y la inmersión. Pausá, arrastrá el control de tiempo o seleccioná **0,5×** para revisar el contacto. Podés cambiar de cámara sin salir del mismo instante y guardar una foto. **Salir** vuelve al resultado de esa caída.

La trayectoria empieza con la postura del último instante jugable. El movimiento del cuerpo, el rebote de la tabla y la tensión de la correa se calculan por separado. La gravedad y el frenado en el agua se aproximan con curvas de movimiento. El audio se amortigua al entrar la cámara en el agua. **Movimiento reducido** elimina el balanceo de cámara de la caída y atenúa el cambio de inclinación.

La repetición se guarda aparte del historial de juego. El reintento individual vuelve al tramo anterior. En turnos, la cámara se apaga al perder, el resultado sigue valiendo cero y la repetición deja intacto el orden de los participantes.

## Verificación

La prueba recorre cuatro trayectorias, comprueba el anclaje de ambos pies, la separación de la tabla, la longitud de la correa y el paso de la cabeza bajo la superficie. En Chrome prueba el cambio de cámara, la reproducción en ambos sentidos mediante el control de tiempo, la media velocidad y el reintento. Incluye un tamaño de pantalla vertical de 390 × 844 en calidad Eco y movimiento reducido. La cámara física y los teléfonos reales quedan fuera de estas pruebas automatizadas.

```sh
node tools/brava.mjs
node tools/test-brava-caida.mjs qa/brava/caida-web
node tools/test-brava-caida.mjs qa/brava/caida-local Brava-Offline.html
node tools/test-brava-turnos.mjs qa/brava/turnos
node tools/test-brava.mjs
```
