// Regenerate the eastern slopes of Cerro Chaltén from Mapzen Terrain Tiles.
// SRTM/GMTED2010 elevations courtesy of the U.S. Geological Survey.
// https://registry.opendata.aws/terrain-tiles/ · https://github.com/tilezen/joerd/blob/master/docs/attribution.md
// Supply the directory containing S50W073.hgt.gz and S50W074.hgt.gz.
// https://s3.amazonaws.com/elevation-tiles-prod/skadi/S50/S50W073.hgt.gz
// https://s3.amazonaws.com/elevation-tiles-prod/skadi/S50/S50W074.hgt.gz
import fs from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'

const root=process.argv[2]
if(!root)throw Error('Uso: node tools/rasante-relieve.mjs <directorio con las dos teselas HGT>')
function tile(west){
 const bytes=gunzipSync(fs.readFileSync(join(root,'S50W0'+west+'.hgt.gz')))
 assert.equal(bytes.length,2*3601*3601)
 return (x,y)=>bytes.readInt16BE(2*(3601*y+x))
}
const east=tile(73),west=tile(74)
// Anchor at 49°S, 73°W. HGT rows run south. In the game we look west,
// so north is screen right. Both tiles include the shared longitude.
const altitude=(x,y)=>x<0?west(3600+x,y):east(x,y)
const width=385,height=145,base=400,step=7
const bytes=Buffer.alloc(width*height)
for(let i=0;i<width;i++){
 const y=1162-i
 assert.equal(east(0,y),west(3600,y))
 for(let j=0;j<height;j++){
  const x=-64+2*j
  const value=(altitude(x-1,y)+2*altitude(x,y)+altitude(x+1,y))/4
  const q=Math.round((value-base)/step)
  assert.ok(q>=0&&q<=255)
  bytes[j*width+i]=q
 }
}
const grid={width,height,base,step,samples:bytes.toString('base64')}
fs.writeFileSync('src/rasante/chalten.json',JSON.stringify(grid)+'\n')
