# Desnivel · Praga | Vueltas 25 a 36

[Jugar](https://gatdeguin.github.io/Juegos/Desnivel.html) · [Biblioteca](https://gatdeguin.github.io/Juegos/) · [Ciclo anterior](RSI2.md)

En el mapa, **Practicar salto** inicia una bajada de 96 metros a 54 km/h. Acelerá, esperá el aviso y saltá. Si vas lento, tomá el puente de la izquierda. Podés repetir el tramo o guardar una foto y un montaje de ocho segundos desde **Ver repetición**. La práctica conserva el récord de la contrarreloj.

![Mismo instante en las dos versiones. De arriba abajo, salto en tercera persona, bóvedas y meta en POV.](praga-rsi3.jpg)

## Qué se probó

| Vuelta | Problema e hipótesis | Antes → después | Prueba y decisión |
| --- | --- | --- | --- |
| 25 | Una imagen detenida prolongaba el giro. Reducir la señal vencida. | 6/9 → 9/9 | Conservar. A 12, 30 y 60 Hz las órdenes frescas pasan completas y a los 240 ms vuelven a cero. También se probó la recuperación. |
| 26 | Un punto anómalo alteraba la calibración. Usar una ventana estable. | 9/27 → 27/27 | Conservar. Una lectura aislada o el lado opuesto no enseñan un gesto. Un valor extremo al final tampoco sustituye a la mediana. |
| 27 | Repetir el salto exigía llegar otra vez a los tejados. Aislar el tramo. | Salida en 0 → 698 m, final en 794 m | Conservar. Nueve comprobaciones del salto, el puente y la caída con reintento. También se contrastó el récord guardado. |
| 28 | Antes del metro 725 faltaba una referencia precisa. Contar la distancia. | 3/5 → 5/5 | Conservar. Se probó el cartel a poca velocidad, el carril del puente y el último aviso en el metro 741. |
| 29 | El total ocultaba dónde se perdía tiempo. Descontar el parcial anterior. | Tiempo total → tres sectores y diferencias | Conservar. La suma reproduce el total con menos de 3,1 ms de error de presentación. Sin solape a 390 y 1280 px. |
| 30 | Al tocar el suelo la cámara se enderezaba de golpe. Separar horquilla y mirada. | En el metro 772 la inclinación adicional pasaba a 0 → −3,3° | Conservar. En 787 queda menos de 0,02°. Se revisaron también las escaleras y el puente. |
| 31 | La bici y el cuerpo giraban juntos. Cruzar la rueda y compensar con torso y cadera. | Giro horizontal → inclinación progresiva y recuperación | Conservar. Vista lateral y trasera en despegue, vuelo y recepción. En el metro 750 el conjunto ocupa aproximadamente el 48 % del alto frente al 49 % anterior. |
| 32 | Las bóvedas ofrecían pocas referencias de profundidad. Añadir relieve y luz. | Pilares lisos → faroles, basas y dovelas | Conservar. Se revisaron los metros 903, 912, 950, 972, 1018 y la salida hacia el peralte. |
| 33 | La llegada se confundía con una recta larga. Enmarcar el arco y las vallas. | Lona plana → pórtico, banderas y paneles | Conservar. Se descartó superponer dos caras a la misma profundidad porque parpadeaban. Se dividió cada bandera en franjas. |
| 34 | El piso sonaba igual en los tejados y el empedrado. Separar resonancia y rodadura. | Una capa de piso → dos capas según velocidad y superficie | Conservar. Se verificaron parámetros de sonido, vuelo y pausa. El audio sigue desactivado al iniciar. |
| 35 | La repetición se perdía al salir. Descargar solo la imagen del juego. | Sin descarga → foto PNG y clip MP4 o WebM | Conservar. Se comprobó la descarga y reproducción en Chrome y Edge. Se corrigió el retorno de la barra al cancelar. |
| 36 | El salto se entendía mejor desde varios ángulos. Montar dos pasadas y mostrar el juego en la ficha. | Una toma → POV, tercera persona y lateral a media velocidad | Conservar. Se probó el cambio de ángulo, la cancelación con Esc y rotación, ambas bibliotecas y el regreso al menú. |

## Evidencia y límites

- Frente a la vuelta 24, los 8.450 pasos hasta el metro 1260 usan las mismas entradas. El comparador verificó posición, tiempo, velocidades, vuelo, caídas, impacto, inclinación, dirección y flexión en 31 capturas. El salto en la contrarreloj midió 27,95 m. Los tiempos simulados fueron 71,500 s por el salto y 73,125 s por el puente, ambos sin caídas.
- Chrome 159, GeForce RTX 3060 Ti, 1280 × 720. Se alternaron tres pasadas por versión con teclado y tres por versión con un video de prueba y el detector local. En las doce pasadas del tramo del tranvía, la mediana entre cuadros fue 16,7 ms y el percentil 95 fue 16,8 ms. La carrera completa con teclado automatizado terminó en 71,425 s de juego, sin caídas. Estos resultados describen este equipo.
- Con el video sintético, las medianas entre la captura y el resultado del detector fueron de 32,3 a 32,7 ms en la versión nueva. No se midió la latencia física de una webcam. Los gestos y la pérdida de seguimiento se evaluaron con series sintéticas. Queda probar giros, frenadas y diez saltos consecutivos con una persona en ambas vistas y con distintas condiciones de luz.
- La exportación toma solo el lienzo 3D, sin webcam, sonido ni interfaz. Ambos navegadores generaron MP4 de aproximadamente 8 s a 1280 × 720. La grabación requiere soporte de MediaRecorder y captura del lienzo. Los archivos se descargan localmente.
- La limitación visual más clara es la repetición del público en la recta final. El siguiente ensayo es variar las siluetas y comprobar que se mantengan visibles los carteles en pantallas chicas.

## Reproducir

Desde la raíz del proyecto con las dependencias instaladas, Chrome, Edge y Playwright disponibles, ejecutá en PowerShell los siguientes comandos.

```powershell
node tools/desnivel.mjs
node tools/test-desnivel.mjs --physics
node tools/test-desnivel-gestos.mjs
node tools/test-desnivel-rsi.mjs
node tools/test-desnivel-camara.mjs
node tools/test-desnivel-salto.mjs
node tools/test-desnivel-praga.mjs
node tools/test-desnivel-audio.mjs
node tools/test-desnivel-tactil.mjs
node tools/test-desnivel-practica.mjs
node tools/test-desnivel.mjs
node tools/test-menu.mjs
$env:CHANNEL='msedge'
node tools/test-desnivel-practica.mjs
node tools/test-desnivel.mjs
```

Para regenerar las dos imágenes de la ficha, ejecutá `node tools/desnivel-portada.mjs` y después `node tools/desnivel.mjs`. Para inspeccionar la jugada, usá `node tools/desnivel-capturas.mjs revision 720t 744p 750p 750t 755t 772p 774t 950p 1260p`. El control de estas capturas está automatizado.
