# FILO · Snowboard en la Patagonia

FILO ofrece seis recorridos, control local por postura, teclado, mando y pantalla táctil. Se puede cambiar entre seguimiento y POV en carrera. Al llegar a meta se puede recorrer la repetición, girar la cámara, reducir la velocidad y guardar una foto. **Mejor curva** coloca la cámara cenital sobre el apoyo más marcado de la grabación, en pausa a 0,25×. Pulsá reproducir para continuar. Se elige entre apoyos sobre nieve y se favorecen cambios de canto. Si no hubo giro, se busca un apoyo estable a buena velocidad.

## Compilación

Desde la raíz del repositorio, instalá las dependencias con `npm ci`. Ejecutá `node tools/filo.mjs` para generar `docs/FILO.html` y `FILO-Offline.html`. El primero usa las imágenes, fuentes y el modelo de pose de la carpeta `docs`. El segundo lleva los recursos incorporados. Para reconstruir también la biblioteca y su menú sin conexión, usá `npm run build`.

Los puntos de pose se procesan en un worker local. Si la cámara no está disponible o no querés usarla, elegí jugar sin cámara. El modo de diagnóstico se activa únicamente con el fragmento `#qa`.

## Arte y escena

- La tabla, el casco con visor panorámico, las prendas, las extremidades y los guantes se construyen en `rider.js`. La postura controla las articulaciones, la flexión de la tabla y los pliegues. Los brazos en primera persona usan un encuadre propio.
- `trail.js` agrupa los objetos por geometría y material, construye la pista en sectores de 40 m y reparte el trabajo de dos sectores futuros entre cuadros. Las búsquedas de la repetición reconstruyen primero la superficie visible. Las sillas del parque, los refugios de meta y las redes usan la misma agrupación por material. Las texturas y programas de sombreado se preparan antes del recorrido. Tras una pausa larga del navegador se procesan como máximo seis pasos de física por cuadro.
- `grandstand.js` usa una malla compartida para los espectadores de ambos lados. El perfil Eco mantiene la primera fila. La animación usa el tiempo y la distancia de la bajada, también al rebobinar.
- La textura de tela `pliegues.jpg` y la rama transparente de lenga `rama.png` se generaron específicamente para FILO con ImageGen. La primera se usa como mapa de relieve y sombreado. La segunda va montada sobre ramas y troncos con volumen. El bosque lejano, la montaña de fondo y las fachadas conservan texturas panorámicas o recortadas. Los modelos, instancias y animaciones de esta actualización son originales del juego. Las licencias de librerías y tipografías están en [docs/licencias](../../docs/licencias/).

### Tercer ciclo visual

La cámara de seguimiento usa el ángulo del terreno, el canto, el contacto con el cajón y la altura de vuelo. En modo estable se deshabilitan los giros automáticos para las maniobras. En el glaciar la vista cenital aparta la bóveda para que se vea la trayectoria bajo el hielo. Las marcas, los brazos, la tabla y las cabinas están dibujados en tiempo real. El horizonte sigue siendo panorámico.

Los haces de luz son geometría con transparencia y prueba de profundidad. La nieve combina el surco de la tabla, partículas individuales y una capa de polvo animada sobre el canto. En Eco se omiten la capa y los haces. La textura de ruido del polvo se calcula localmente a partir de una semilla fija. La actualización reutiliza las texturas de FILO y no descarga arte nuevo.

## Pruebas

Ejecutá los comandos desde la raíz con Chrome instalado. Los ejemplos con variables de entorno usan PowerShell.

```powershell
node tools/test-filo.mjs --unit
node tools/test-filo-rsi.mjs
node tools/test-filo-tramos.mjs
node tools/test-filo.mjs
$env:OFFLINE='1'
node tools/test-filo.mjs
$env:OFFLINE=$null
node tools/test-filo-audio.mjs qa/filo-audio
node tools/filo-secuencia.mjs qa/filo-series curva,indy,hielo,bosque,lengas,meta
$env:FILO_CLIP='1'
node tools/filo-secuencia.mjs qa/filo-clips curva,indy,hielo,lengas,meta
$env:FILO_CLIP=$null
node tools/bench-filo.mjs qa/filo-alta FILO-Offline.html alta 2310 3
node tools/bench-filo.mjs qa/filo-meta FILO-Offline.html alta 4 3 meta
```

La prueba de tramos mide solo el trabajo de CPU en la construcción del terreno y verifica su cobertura. Las series de imágenes usan entradas reproducibles a 30 muestras por segundo y no sirven para estimar FPS. Para medir la cadencia, `bench-filo.mjs` usa el bucle normal, calentamiento y tres pasadas por pista. Cada dígito selecciona una ruta desde cero. El modo `meta` mide los últimos 512 m de Aurora. El indicador de respuesta mide la inclinación después del evento de teclado en el navegador. La latencia física de la cámara y la pantalla requiere una prueba con dispositivos reales.

El archivo JSON incluye información de WebGL, los intervalos tardíos y su posición. Cada entrada de `details` contiene distancia, intervalo, duración del callback de animación, tiempo de compilación y enlace, bytes de buffers nuevos, tiempo de carga, llamadas de carga y marca horaria en milisegundos. Para diagnosticar pausas se puede activar `FILO_PROBE=1`, que registra también los intervalos largos de un worker independiente.
