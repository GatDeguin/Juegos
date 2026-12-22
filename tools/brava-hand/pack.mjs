// Bake Blender's metres into 10 µm units. Six source groups, up to four
// influences per vertex. The fingers and both hands share this one mesh.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {vertices,faces}=JSON.parse(readFileSync(process.argv[2],'utf8'))
const data=Buffer.alloc(vertices.length*14+faces.length*6)
let offset=0
for(const row of vertices){
  assert.equal(row.length,11)
  for(const value of row.slice(0,3)){
    data.writeInt16LE(Math.round(value*1e5),offset)
    offset+=2
  }
  data[offset++]=Math.round(200*row[3])
  data[offset++]=Math.round(255*row[4])
  const weights=row.slice(5)
  assert.ok(weights.filter(w=>w>0).length<=4&&Math.abs(weights.reduce((a,b)=>a+b)-1)<.0001)
  for(const w of weights)data[offset++]=Math.round(255*w)
}
for(const tri of faces){
  assert.equal(tri.length,3)
  for(const i of tri){
    assert.ok(i>=0&&i<vertices.length)
    data.writeUInt16LE(i,offset)
    offset+=2
  }
}
assert.equal(offset,data.length)
const module='// Blender 5.3 · tools/brava-hand/pack.mjs\nexport const count='+vertices.length+'\nexport const skin="'+data.toString('base64')+'"\n'
writeFileSync(new URL('../../src/brava/palm.js',import.meta.url),module)
