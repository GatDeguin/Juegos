// Recursos CC0 de MakeHuman integrados en Tenis. Sin peticiones de red durante el juego.
import fs from 'node:fs'
const src=fs.readFileSync('tenis-pov.html','utf8')
function read(id){
 const start=src.split('id="'+id+'">')[1]
 if(!start)throw new Error('Falta '+id)
 return JSON.parse(start.split('</script>')[0])
}
const {m}=read('hdata')
const assets={bones:m.bones,parts:m.parts.filter(p=>!['socks','shoes'].includes(p.name)),crowd:read('cdata').filter(p=>p.name.endsWith('_lo'))}
fs.writeFileSync('src/tiro-atletas.js','// MakeHuman CC0. Generado por tools/tiro-atletas.mjs\nexport default '+JSON.stringify(assets)+'\n')
