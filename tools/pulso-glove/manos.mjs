import fs from 'node:fs'

// Reuse the project's CC0 MakeHuman hand, rest pose and joint limits.
// Only the right hand is embedded. Both actors use the same buffers.
export function manosPulso(){
  const base=new URL('../../src/dardos/',import.meta.url)
  const file=f=>fs.readFileSync(new URL(f,base))
  const {mesh,hand}=JSON.parse(file('pack/geo.json'))
  const part=mesh.find(m=>m.name==='mano')
  const start=part.p,end=part.i+part.ni*2
  const data=file('pack/geo.bin').subarray(start,end)
  for(const id of ['p','u','i','n','j','w'])part[id]-=start
  const {rest,open,grip,f,p}=JSON.parse(file('grip.json'))
  return JSON.stringify({hand,part,rest,open,grip,f,p,
    data:data.toString('base64'),skin:file('pack/mano_d.webp').toString('base64'),
    normal:file('pack/mano_n.webp').toString('base64')})
}
