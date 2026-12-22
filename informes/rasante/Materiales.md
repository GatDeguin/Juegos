# RASANTE · Materiales del juego

La [dirección visual](../../propuestas/rasante/Prompt.md) incluye los textos de las doce referencias, las imágenes de portada y llegada y las tres poses de prueba. Estas últimas son imágenes generadas y se usan únicamente en las pruebas automatizadas.

La cámara del juego renderiza geometría de Three.js. El glaciar y la roca llevan mapas de superficie. El panorama se proyecta sobre una esfera y el Fitz Roy tiene su propia malla. Cada lenga cercana combina dos superficies curvas y una copa inclinada. El espejo de hielo y, en calidad alta, el lago reflejan la escena desde una cámara virtual.

Los siguientes textos se usaron para generar recursos con ImageGen. El juego usa copias comprimidas en WebP.

## Panorama

Wide 2.4:1 full-bleed epic photorealistic panorama MATTE PAINTING for a 3D game skybox. POV from a very high altitude above an enormous glacial valley in Patagonia over a sea of low peach clouds. Three absolutely iconic towering slightly inclined needle-shaped granite peaks clustered just slightly to the right of the horizontal center, lit bright ORANGE GOLD by dawn from the left, like the fantastic Fitz Roy peaks, fine fissures, wind whipping frost off the tops against a deep pale blue sky with broken glowing peach clouds. Left and right: walls of distant snowcapped mountain ranges recede into perspective, peach edges, indigo and cyan shadows. At bottom center an almost impossibly far-down turquoise winding glacier lake, disappearing out bottom of picture. Mountains get slightly misty in the distance. Dramatic SUNRISE glow from top LEFT. Horizon line 52% from top, peaks from 22% to 60%. Highly detailed. NO FOREGROUND cliff, ice, snowbank, no people, no interface, no wingsuit, no text, no aircraft or birds, no watermark. Cinematic photographic realism, crisp and uplifting colors, all the image represents terrain far away. Landscape widescreen.

## Hielo

Use case: texture map. Square SEAMLESS TILEABLE edge to edge photorealistic texture of a wall of deep blue translucent glacier ice, viewed straight on orthographically covering a 9 meter section. Very three dimensional striations and scalloped facets like a natural hollow in Perito Moreno glacier. Gorgeous pools of glowing deep saturated turquoise blue ice, patches of rich dark blue, white curving fissures and air bubbles, minerals, frosted crystalline edges, photographic detail down to micro scale. Predominantly rich varied medium cobalt and glacial cyan. Flat even lighting with internal refraction, no gradient across the whole tile. Pure texture in all corners. No borders, no grid, no horizon, no humans, no scenery, no text.

## Granito

Photorealistic PBR texture square tile SEAMLESS REPEATING, absolutely edge-to-edge orthographic flat diffuse COLOR MAP of a vertically striated dark charcoal warm gray GRANITE CLIFF in Patagonia covering 14 by 14 meters. Wet rock, deep fissures, thin long roughly vertical bands of sharp chiseled facets of shiny silver slate and rock, tiny scattered muted rust colored lichens, gritty silver details with spectacular jagged relief, natural geological formation, soft light from the upper left, no gradient. Gray midtones with mineral warm gray and deep cool gray. No horizon, no sky, no plants, no water, no path, no frames, no text, no grid.

## Lenga

Game asset for 3D game. Transparent PNG. Single isolated entire realistic Patagonian high mountain lenga tree in red-orange autumn foliage with a naturally irregular windblown form, thin dark gnarled trunk splitting into branches low, spreading billows of small warm scarlet to rust to golden-orange leaves, visible individual clusters separated by small gaps. Sun from top left, dark crimson shadowed foliage masses. Photorealistic, viewed from above at a 30 degree angle, centered trunk, symmetrical. Wide crown, whole tree centered and inside the square with tiny transparent margin. No ground, snow, rocks, mountain or background whatsoever. No shadow on ground.

## RSI 9 · Paredes del valle

Usamos el material escaneado [Cliff Side, Poly Haven](https://polyhaven.com/a/cliff_side) bajo [CC0](https://creativecommons.org/publicdomain/zero/1.0/). Dario Barresi y James Ray Cock fotografiaron el material y Jenelle van Heerden procesó la captura. Partimos de arenisca escaneada. La granulometría, la escala de las fracturas y la coloración de las paredes son una interpretación artística del granito del valle.

Para repetir el empaquetado, guardá los mapas JPEG de 1K de color difuso, oclusión y rugosidad, desplazamiento y normales OpenGL en una carpeta y ejecutá `node tools/rasante-pack-rock.mjs RUTA`. El script comprueba las huellas, genera dos WebP de 1024 píxeles de lado y reduce la altura a una tabla de 128 × 128. Los archivos generados están en `src/rasante/`. La compilación normal y el juego sin conexión funcionan con esos archivos.

### Fotografías de medición

El buscador lee un resumen numérico de contraste y luminancia por región. Los JPEG de las fotografías de referencia se quedan fuera del juego y de la entrega. La tabla registra el orden para volver a generar el resumen. Las licencias corresponden a las fotografías originales.

| Archivo local | Uso | Fotografía y autoría | Licencia |
|---|---|---|---|
| photo0.jpg | Ajuste | [Fitz Roy, cara este, Gagea](https://commons.wikimedia.org/wiki/File:Fitz_Roy_%28east_face%29_01.JPG) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| photo1.jpg | Validación | [Climber on Fitz Roy, Kristoffer Szilas](https://commons.wikimedia.org/wiki/File:Climber_on_Fitz_Roy.jpg) | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| photo2.jpg | Validación | [Aguja Poincenot, cara este, Gagea](https://commons.wikimedia.org/wiki/File:Aguja_Poincenot_%28east_face%29.JPG) | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| photo3.jpg | Ajuste | [Cracks in granite cliff, W.carter](https://commons.wikimedia.org/wiki/File:Cracks_in_granite_cliff.jpg) | [CC0](https://creativecommons.org/publicdomain/zero/1.0/) |
| photo4.jpg | Evaluación posterior | [Climbers on El Capitan, Mike McBey](https://commons.wikimedia.org/wiki/File:Climbers_on_El_Capitan_%2825309010797%29.jpg) | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |

Con las cinco originales, `node tools/rasante-photometry.mjs RUTA` verifica los archivos y vuelve a crear `tools/rasante-photometry.json`. El [protocolo](Bucle-RSI.md) explica qué se mide y cómo se conserva la separación entre ajuste y evaluación.


## RSI 10 · Hielo y cordillera

- [Mount Fitz Roy at Sunset, Masa Sakano](https://commons.wikimedia.org/wiki/File:Mount_Fitz_Roy_at_Sunset.jpg), [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0/). Se conserva la vista previa de Wikimedia de 1280 × 746. La adaptación del macizo, con malla de relieve, proyección y color bajo luz rasante, se comparte con la misma licencia. Está en `src/rasante/fitz.js` y `src/rasante/fitz-roy.jpg`. La profundidad es una estimación artística.
- [Closeup of cracks in ice Perito Moreno Glacier, amanderson2](https://commons.wikimedia.org/wiki/File:Closeup_of_cracks_in_ice_Perito_Moreno_Glacier_Los_Glaciares_National_Park_Argentina.jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). A partir de un recorte del frente, `tools/rasante-pack-ice.mjs` genera un mapa de fisuras, grano y variación local de brillo. La altura es una aproximación a partir del contraste. Esta foto también aporta medidas al ajuste.
- [Muralla de hielo en el Glaciar Perito Moreno, Brandon Antonio Segura Torres y Priscilla Vieto Bonilla](https://commons.wikimedia.org/wiki/File:Muralla_de_hielo_en_el_Glaciar_Perito_Moreno.jpg), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Referencia de ajuste de luminosidad y color.
- [Blue ice, Moyan Brenn](https://commons.wikimedia.org/wiki/File:Blue_ice_%289997830314%29.jpg), [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/). Cuatro regiones de la vista previa de 960 píxeles de ancho se utilizaron para validar el aspecto del hielo en cámara de casco.
- [Muro de hielo del Glaciar Perito Moreno, Brandon Antonio Segura Torres y Priscilla Vieto Bonilla](https://commons.wikimedia.org/wiki/File:Muro_de_hielo_del_Glaciar_Perito_Moreno.webm), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). La medición posterior toma trece muestras del video desde el lago y conserva estadísticas. Los fotogramas del video quedan fuera de la distribución.

El menú **Cómo volar** incluye los créditos de los dos materiales incorporados al juego. Las estadísticas de referencia se distribuyen en `tools/rasante-ice-photo.json` y `tools/rasante-film.json`. Podés regenerarlas con `node tools/rasante-ice-photo.mjs RUTA` y `node tools/rasante-film.mjs CICLO VIDEO.webm`. El primer comando busca las fotos de la muralla y de las grietas como `source0.jpg` y `source1.jpg`, y la vista previa islandesa como `thumb3.jpg`. El segundo requiere una versión base del ciclo para comparar las dos compilaciones.


## RSI 11 · Segunda filmación del glaciar

La primera [filmación del muro](https://commons.wikimedia.org/wiki/File:Muro_de_hielo_del_Glaciar_Perito_Moreno.webm) pasó a ser referencia de ajuste de la iluminación. Para contrastar el resultado se usó otra toma de los mismos autores, [Desprendimiento de iceberg en glaciar Perito Moreno](https://commons.wikimedia.org/wiki/File:Desprendimiento_de_iceberg_en_glaciar_Perito_Moreno.webm), de Brandon Antonio Segura Torres y Priscilla Vieto Bonilla, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Son vistas del mismo glaciar bajo condiciones distintas. En el segundo video se muestrean seis regiones de la pared a la izquierda del desprendimiento, a 1, 4, 7, 10, 13 y 16 segundos. Se guardan las medidas de color, luz y detalle y las coordenadas de los recortes en `tools/rasante-calving.json`. Los videos originales no se incluyen en el juego.
