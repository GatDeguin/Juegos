# Golf Serrano · Visibilidad desde el tee

En Bosque se superponían la bruma a ras del suelo, la dispersión de luz en el aire y el resplandor del sol. En el primer hoyo costaba distinguir la calle de la línea de árboles.

| Bosque, hoyo 1 · Antes | Modo Auto |
| --- | --- |
| ![Salida anterior](antes.jpg) | ![Salida con bruma baja](auto.jpg) |

[Las 12 salidas anteriores](hoyos-antes.jpg) · [Las 12 salidas en Auto](hoyos-auto.jpg)

Cada fila corresponde a una cancha. De arriba hacia abajo se ven Bosque, Sierra, Costa y Desierto. Las columnas muestran los hoyos 1, 2 y 3. Son capturas del juego en Chrome a 1280 × 720, en calidad alta, con la misma cámara en tercera persona y sin indicadores.

## Cómo probarlo

Abrí [Golf Serrano](https://gatdeguin.github.io/Juegos/Golf.html?v=fda1a82e) y elegí Bosque. Antes de pegarle a la pelota, abrí **☰ → Niebla**, elegí un ajuste y tocá **Seguir jugando**. Compará el contorno de los pinos y la zona de caída. La elección queda guardada en el navegador.

- **Auto** es el ajuste inicial. Reduce un 77 % la densidad de la bruma atmosférica hasta 430 m y recupera gradualmente la densidad anterior a 1100 m. Conserva una capa baja y tenue en Bosque y Costa. En Sierra y Desierto esa capa se apaga.
- **Sin niebla** quita la bruma atmosférica, la capa baja y los haces de luz volumétrica en todas las canchas.
- **Original** recupera la iluminación atmosférica y el enfoque anteriores. En los otros dos modos se reduce el desenfoque al apuntar, golpear y seguir la pelota.

## Comprobaciones

Verificamos la persistencia al recargar y los tres ajustes durante una ronda. Se mantuvieron el hoyo, la puntería, la posición de la pelota y el número de golpes. Probamos los menús en escritorio y en una ventana de 390 × 844 en Chrome, sin dispositivo móvil físico.

Las pruebas automatizadas de Golf cubrieron 96 recorridos simulados de swing y putt, 805 cuadros de movimiento, 33 comprobaciones de contacto y orientación del palo, teclado y alternancia de turnos. La descarga completa conserva los otros once juegos y el menú de la versión anterior.
