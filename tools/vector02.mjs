import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

// Mantener las fuentes y el lector de manos compartidos.
// La versión nueva arranca con su propio módulo, sin ejecutar la partida 0.1.
export function buildVector02({esbuild,offline,portable,modules,chapters,radio}){
 const read=file=>fs.readFileSync(file,'utf8')
 const prev=read('src/base/ve.html')
 const fonts=prev.match(/@font-face\{[^}]+\}/g).join('\n')
 const clips={mara:chapters[0].lines[1],
   tunnel:chapters[4].lines[1],core:chapters[9].lines.find(v=>v.who==='Ícaro'),
   finish:chapters[10].lines.filter(v=>v.audio).slice(0,1).map(v=>({...v,who:'Zero'})),
   empty:{...radio.empty,who:'Zero'}}
 const base='src/vector02/'
 const js=esbuild.buildSync({entryPoints:[base+'app.js'],nodePaths:[path.resolve(modules)],target:'es2022',
  bundle:true,charset:'utf8',format:'iife',minify:true,write:false,legalComments:'inline',
  define:{__VZ_CLIPS__:JSON.stringify(clips)}}).outputFiles[0].text
 new vm.Script(js)
 const shell=read(base+'screen.html').replace('/*STYLE*/',()=>fonts+read(base+'game.css'))
 const code='<script>'+js.replaceAll('</script','<\\/script')+'</script>'
 const make=pack=>shell.replace('<!--GAME-->',()=>pack+code)
 const out='VectorZero-Webcam.html'
 fs.writeFileSync('docs/'+out,make(''))
 if(portable)fs.writeFileSync(out,make(offline))
 console.log('Vector Zero 0.2',Math.round(fs.statSync('docs/'+out).size/1024),'KiB web')
}
