"""Empaquetá los juegos después de node tools/build.mjs. No reemplaza un ZIP previo."""
from pathlib import Path
import argparse
from hashlib import sha256
from zipfile import ZipFile, ZIP_DEFLATED
import re
parser=argparse.ArgumentParser()
parser.add_argument('--comparar', type=Path, help='Carpeta con las versiones portables probadas')
parser.add_argument('--archivo', type=Path, default=Path('Juegos-Arcade-Offline.zip'))
args=parser.parse_args()
menu=Path('Jugar.html')
titles=re.findall(r'href="([\w-]+\.html)"',menu.read_text(encoding='utf-8'))
if len(titles)!=23 or len(set(titles))!=23:
 raise ValueError('Se esperaban 23 enlaces de juego únicos en Jugar.html')
for name in titles:
 f=Path(name)
 if args.comparar and f.read_bytes()!=(args.comparar/name).read_bytes():
  raise ValueError('Cambió el juego probado '+name)
print(titles)
pages=[menu]+[Path(n) for n in titles]
files=pages+list(Path('docs/licencias').glob('*.txt'))
zipfile=args.archivo
with ZipFile(zipfile,'x',ZIP_DEFLATED,compresslevel=6) as z:
 for f in files:z.write(f, str(f).replace('docs/','').replace('docs\\',''))
 z.writestr('LEEME.txt',f'''FICHINES · {len(titles)} JUEGOS
Convertí tu casa en un salón de arcade con solo la webcam.

Extraé el ZIP completo y abrí Jugar.html en Chrome o Edge con aceleración gráfica.
Mantené los {len(pages)} archivos HTML en la misma carpeta. No se necesita conexión.
Elegí una portada y apretá ? o Y en el mando. Las flechas recorren las guías.
La webcam se procesa en el dispositivo. Riendas requiere webcam y permiso
del navegador. En los demás juegos podés usar los controles alternativos.
Despejá el espacio y hacé gestos cortos. Para patear no hace falta una pelota.

https://gatdeguin.github.io/Juegos/
https://github.com/GatDeguin/Juegos
Los créditos y permisos están en licencias y en el proyecto de cada juego.
''')
with ZipFile(zipfile) as z:
 if z.testzip() is not None:
  raise ValueError('El ZIP contiene errores de lectura')
 for f in pages:
  if z.read(f.name)!=f.read_bytes():
   raise ValueError('El contenido no coincide con '+str(f))
print(zipfile.stat().st_size,sha256(zipfile.read_bytes()).hexdigest())
