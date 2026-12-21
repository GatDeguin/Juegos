# Pulso · Boxeadores del ring

La anatomía, las proporciones de partida y los pesos provienen de [MPFB 2, revisión 30c159e](https://github.com/makehumancommunity/mpfb2/tree/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data). Los datos base están bajo [CC0 1.0](https://github.com/makehumancommunity/mpfb2/blob/master/LICENSE.md). Crédito a MakeHuman Community, Data Collection AB, Joel Palmius y Jonas Hauquier.

La piel, las cejas, los ojos y los tres peinados proceden del [paquete de recursos de sistema CC0](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). Se utilizan las rutas indicadas en [boxer_mesh.py](../../tools/boxer_mesh.py). El proyecto incorpora las mallas adaptadas y los mapas comprimidos. El código de MPFB no forma parte del juego.

Los guantes son el modelo original de Pulso en [pu.blend](pu.blend). El pantalón, el calzado, la adaptación de las proporciones, los materiales y la animación de combate se generan en el proyecto.

## Reconstrucción de los recursos

Prepará un directorio local temporal. Desde el subdirectorio `src/mpfb/data` de la revisión anterior, copiá los siguientes archivos conservando solo su nombre.

- `3dobjs/base.obj`
- `rigs/standard/weights.game_engine.json`
- `targets/macrodetails/african-male-young.target.gz`
- `targets/macrodetails/caucasian-male-young.target.gz`
- `targets/macrodetails/asian-male-young.target.gz`
- `targets/macrodetails/universal-male-young-maxmuscle-averageweight.target.gz`
- `targets/macrodetails/universal-male-young-maxmuscle-maxweight.target.gz`

Guardá también el [ZIP del sistema](https://files.makehumancommunity.org/asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip) como `core.zip` en ese directorio. Desde la raíz de Juegos ejecutá estos comandos con la ruta de esa carpeta, Python con NumPy y Playwright con Chrome.

```sh
python tools/boxer_mesh.py RUTA
node tools/boxer-textures.mjs RUTA
node tools/build.mjs --pulso
```

El binario contiene la longitud del encabezado en cuatro bytes little endian, un JSON con articulaciones y rangos, y las secciones de vértices e índices. El cuerpo usa cuatro influencias por vértice. La malla se recorta bajo el cinturón y dentro de los guantes. Los accesorios faciales siguen el hueso de la cabeza.

El archivo web y el autónomo llevan los mismos recursos embebidos. Una compilación normal utiliza los dos archivos ya convertidos sin depender del ZIP ni de un servicio externo.
