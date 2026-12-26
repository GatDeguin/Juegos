# Arte de Desnivel

La [propuesta original](../../propuestas/desnivel/Prompt.md) conserva la dirección de arte y los prompts de las veinte imágenes conceptuales. La portada (`home.webp` y `docs/desnivel.webp`), el mapa (`map.webp`), la guía (`poses.webp`) y la meta (`finish.webp`) usan el arte base de las tomas 01, 02, 04 y 20, respectivamente. Las imágenes están comprimidas en WebP.

La bicicleta, el ciclista, el circuito, las casas, los puentes y el tranvía son geometría 3D construida en `city.js` y `bike.js`. La madera, las tejas, los indicadores y el reloj se dibujan en Canvas. La interfaz y las cifras de la carrera se generan con HTML y CSS. Three.js renderiza la partida y la repetición.

## Dirección y mandos

La potencia, las abrazaderas, la corona y los reguladores se editan en `arte/desnivel/potencia.blend`. Las cotas, materiales y puntos de unión están en `arte/desnivel/potencia.json`. Para volver a generar `src/desnivel/potencia.bin`, ejecutar desde la raíz del proyecto con Blender 5.3.

```sh
blender -b arte/desnivel/potencia.blend --python-exit-code 1 -P tools/desnivel-potencia.py
node tools/desnivel.mjs
node tools/test-desnivel-manubrio.mjs
```

`hardware.js` lee la malla compacta y los acabados por vértice. El exportador convierte las coordenadas de Blender a los ejes de Three.js y hornea la oclusión de las ranuras. El origen está en el centro del manubrio. La dirección gira en torno al eje de la tapa, a 54 mm del origen.

`controls.js` genera el perfil variable del manubrio, la fibra de carbono, los frenos y los latiguillos. `gloves.js` define la forma y la textura del guante. Las manijas y los índices se mueven con la presión del freno en `bike.js`. Para grabar el montaje sin interfaz en primera persona, usar `node tools/desnivel-clip.mjs --pov --1080`.

## Luz y materiales de Praga

La luz de entorno usa [Belfast Sunset Pure Sky](https://polyhaven.com/a/belfast_sunset_puresky) de Poly Haven, bajo CC0. El empaquetador de Desnivel incluye la copia de `docs/tenis/belfast_sunset_puresky_1k.hdr` dentro de los dos HTML. El horizonte visible sigue siendo `sky.webp`. No hay consultas remotas durante la carrera.

`optics.js` resuelve la imagen de alta calidad en luz lineal. `surfaces.js` varía desgaste y rugosidad. `district.js` genera detalles arquitectónicos y vegetación. `kit.js` construye las prendas y el casco sobre la animación de la bici. Las tomas del comparador se hicieron con la misma simulación en ambas versiones. El juego no las utiliza para dibujar la carrera.

## Mirador y jardineras

El [modelo de la jardinera](../../arte/desnivel/jardinera.blend) se armó en Blender 5.3 a partir de [las medidas de dos secciones](../../arte/desnivel/parts.json). La repisa, las ménsulas, la maceta y la tierra forman la primera sección. La segunda tiene cinco matas de geranio con 19 grupos de flores y cuatro guías de hiedra. La escena usa materiales propios y geometría estática.

Para regenerar la malla con Blender en el PATH, corré `blender -b arte/desnivel/jardinera.blend --python tools/desnivel-exportar.py` desde la raíz del repositorio. El exportador convierte los ejes de Blender al sistema de Three.js, comparte vértices y empaqueta posiciones, normales, colores e índices en `jardinera.bin`. Después ejecutá `node tools/desnivel.mjs`. La malla se distribuye dentro del HTML y se reutiliza en las fachadas visibles.

Las cúpulas y agujas de `skyline.js` ocupan posiciones fijas en el mundo. El horizonte más lejano conserva el panorama original de Praga. En `park.js` se generan ramas, corteza y hojas a partir de la posición de cada árbol. Las ramas cercanas proyectan sombras en calidad alta.

## Texturas generadas para el circuito

Se usó ImageGen integrado. El árbol y el público tienen fondo transparente. Las siguientes instrucciones se conservan en su idioma original.

### sky.webp

Generate a NEW extremely wide 3:1 panorama matte painting texture for a downhill game. Photographic view FROM the top of the historic hill of PRAGUE looking across the Vltava. Landscape fills the frame from edge to edge. Horizon about 43% down from top of frame. Luminous light blue sky with thin long glowing peach clouds and the sun at the right edge. Lower half is UNINTERRUPTED distant Prague cityscape with red rooftops, copper domes, Gothic cathedral spires, winding Vltava River and arched bridges reflecting golden late afternoon light, distant hills soft atmospheric haze. Rooftops all the way to bottom. Absolutely NO foreground, no railings, no roads or framing, trees in the distance only. Photorealistic detailed saturated warm summer sports game color grade. No text or HUD. Ultra wide 3:1 rectilinear shot.

### facade.webp

Square seamless architectural texture atlas, 2x2 perfectly equal SQUARE panels in contact, no gaps, NO borders. Each quarter is a different highly realistic PHOTOGRAPH of an old ornate Prague baroque apartment building facade, flat frontal orthographic scan, 3 floors high, 3 aligned windows per floor, a wooden double door on ground level, ornate stucco pediments over windows, beautiful detailed cornices and stone base, aged plaster walls, some flower boxes with red geraniums, reflecting windows dark blue. Building colors: top left peach salmon, top right ivory cream, bottom left faded ochre yellow, bottom right pale old mint green. Fill each square perfectly to the edges with only the 3 floors of vertical wall. NO roofs whatsoever, no sky, no sidewalk or street, no people, trees, signs or text, no perspective. Soft even daylight without cast shadows. For UV mapping to 3D game geometry. Authentic european elegance.

### paving.webp

Square perfectly repeating seamless PBR color map for old Prague historic cobblestone street. Perfectly perpendicular straight overhead view. Fill entire image edge-to-edge with about 22 rows of small irregular staggered rectangular granite cobblestone setts of mixed warm sandstone warm grey and charcoal grey, rough worn edges, dark fine gaps, subtle wear and tiny flecks of moss in a few gaps. Mid value. Beautiful tactile photographic material, ambient occlusion. No cast shadows or reflections, no perspective, no objects, no border, flat even lighting, authentic Prague street. Horizontally and vertically tileable.

### stone.webp

Seamless PBR albedo texture material of a vertical old historic Prague sandstone retaining wall, worn warm ochre grey beige stone masonry staggered horizontal blocks with eroded edges, aged dark seams, patches of chipped off tan plaster and subtle moss stains and small ivy tufts here and there, roughly 10 courses tall. Perfectly flat front orthographic square image, detailed full bleed photograph in diffuse daylight, no directional shadows. For 3D game texture mapping. Tileable seamless edges in both axes. No other objects, no borders.

### Sonido de la bajada

Los efectos originales de aire junto al casco, cubiertas sobre adoquines y aplausos de la llegada se generaron con Sound. Se recortaron, filtraron y fundieron los extremos para repetirlos en bucle. `aire.bin`, `cubiertas.bin` y `publico.bin` contienen MP3 a 32 kHz integrados en el HTML. `samples.js` los entrega a Web Audio al activar el sonido.

`audio.js` sintetiza el mecanismo de rueda libre, las juntas de madera, los escalones, la campana, los frenos y los impactos. El reloj de carrera conserva los eventos para el video y la repetición. La grabación recibe la mezcla del juego a la salida del compresor.

Estas pruebas verifican las superficies, los niveles y la grabación en Chrome desde la raíz del repositorio.

```sh
node tools/test-desnivel-audio.mjs
node tools/desnivel-escucha.mjs qa/desnivel/audio/prueba
node tools/test-desnivel-clip-audio.mjs
```

### tree.webp

Photorealistic isolated complete large mature leafy linden park tree cutout for a 3D game. Natural asymmetric wide rounded canopy of dense rich lime and deep olive green leaves, strong late afternoon golden highlights to right, branching grey brown trunk. Slight gaps between leaf clusters to see through. Entire single tree from base of trunk to crown centered in square image with transparent background. No ground or shadow.

### crowd.webp

A photoreal transparent background isolated cutout asset for the crowd at the finish line of a mountain biking race. Wide landscape 3:1 aspect ratio. A single compact row of eleven full length adult European spectators, diverse ages, hairstyles and builds, enthusiastically cheering facing the camera, some clapping, smiling and waving arms overhead, a few recording with phones. Head to feet full bodies standing side by side close together. They wear varied realistic late summer street clothes in sunny muted jewel tones. Natural warm sunlight from the right, detailed faces, high detail. All people completely inside the frame. Only people. No barriers, signs, logos, text, scenery, shadows, no ground or backdrop. Transparent background.
