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

// Sample the two flanks separately along the Fitz Roy river towards Lago
// Torre. Valley axis in arcseconds from 49°S, 73°W, traced on the HGT grid.
// The game compresses one second of longitude (~20 m) to 10 m of flight.
const river=[[278,1214],[224,1208],[180,1213],[146,1212],[112,1195],[88,1187],
 [52,1198],[30,1196],[4,1173],[-27,1155],[-55,1165],[-92,1170]]
const shoulders=[]
for(let x=278,k=1;x>=-92;x--){
 while(x<river[k][0])k++
 const [a,b]=river[k-1],[c,d]=river[k]
 const axis=Math.round(b+(d-b)*(x-a)/(c-a))
 const mean=y=>(altitude(x-1,y)+2*altitude(x,y)+altitude(x+1,y))/4
 const floor=mean(axis)
 // South on the left, north on the right. Heights above the valley
 // at ~680 m and ~1.6 km across it, in metres rather than absolute datum.
 shoulders.push([22,52,-22,-52].map(offset=>Math.round(mean(axis+offset)-floor)))
}
fs.writeFileSync('src/rasante/flanks.json','[\n'+shoulders.map(a=>JSON.stringify(a)).join(',\n')+'\n]\n')
