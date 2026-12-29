// node tools/verificar-revision.mjs [--list] [--unit] [--verbose] [22 ... 01]
// Lista cerrada de pruebas del proyecto. No construye juegos ni abre el perfil del usuario.
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
// Un asterisco identifica las pruebas con un Chrome nuevo. Las demás se ejecutan en Node.
const plan=[
 [22,'NÁCAR','*nacar-fauna'],
 [21,'TORRENTE','*torrente-brazos'],
 [20,'PERALTE','peralte-tabla','peralte-caidas --sim'],
 [19,'APOGEO','apogeo-aproximacion','apogeo-retorno --unit','apogeo-cupula --unit'],
 [18,'POLVAREDA','polvareda-escuela'],
 [17,'TERCER TOQUE','tercer-toque-bloqueo','*tercer-toque-camara'],
 [16,'PIQUE','*pique-inmersion'],
 [15,'LA ÚLTIMA RONDA','dardos-gesto','dardos-reglas'],
 [14,'CHUZA','chuza-inmersion'],
 [13,'LIZA','liza-optica.test','liza-retrato.test'],
 [12,'RASANTE','rasante-impacto --sim'],
 [11,'BRAVA','brava-contacto','brava-agua'],
 [10,'FILO','filo-costes','*filo-paralaje'],
 [9,'DESNIVEL','desnivel-impacto-audio','*desnivel-paralaje'],
 [8,'ESGRIMA','*esgrima-frase'],
 [7,'FERIA NOCTURNA','*feria-puntaje'],
 [6,'GOLF SERRANO','golf-seguimiento'],
 [5,'TIRO LIBRE','tiro-fisica','tiro-movimiento --unit'],
 [4,'TENIS POV','*tenis-recepcion'],
 [3,'VUELO SALVAJE','*vuelo-rondas'],
 [2,'VECTOR ZERO','*vector-cobertura','*vector-mezcla'],
 [1,'PULSO BOXING','bolsa','pulso-golpes','*bolsa-material','*pulso-contacto','*pulso-guia','*pulso-mezcla','*pulso-historia']
]
const args=process.argv.slice(2)
const list=args.includes('--list'),unit=args.includes('--unit'),verbose=args.includes('--verbose')
const ids=args.filter(x=>x!=='--list'&&x!=='--unit'&&x!=='--verbose').map(s=>{
  if(!/^\d{1,2}$/.test(s)||+s<1||+s>22)throw new Error('Número de juego fuera de 01–22. '+s)
  return +s
})
const tests=plan.flatMap(([id,name,...scripts])=>scripts.map(entry=>{
 const web=entry.startsWith('*')
 const [base,...flags]=entry.replace(/^\*/,'').split(' ')
 const file='tools/'+(base.endsWith('.test')?'':'test-')+base+'.mjs'
 return {id,name,web,file,flags}
})).filter(t=>(!ids.length||ids.includes(t.id))&&(!unit||!t.web))
if(!tests.length)throw new Error('No hay pruebas de ese tipo para la selección.')
for(const {file} of tests)if(!existsSync(resolve(root,file)))throw new Error('Falta '+file)
const failed=[]
const env={...process.env}
for(const k of ['TENIS_PREFIX','TENIS_REDUCIR','ESTUDIO_OUT','MANOS_PRUEBA','MEDIR','CALIDAD','CHANNEL'])delete env[k]
for(const {id,name,web,file,flags} of tests){
 const label=String(id).padStart(2,'0')+' '+name+' · '+(web?'Chrome':'Node')
 const cmd=[file,...flags]
 const line=label+' · node '+cmd.join(' ')
 console.log(line)
 if(list)continue
 const result=spawnSync(process.execPath,cmd,{cwd:root,env,shell:false,windowsHide:true,encoding:'utf8',maxBuffer:12*1024*1024})
 if(result.status!==0||result.error){
  console.error(result.error?.message||result.signal||'Salida '+result.status)
  console.error((result.stdout||'').slice(-900),(result.stderr||'').slice(-1600))
  failed.push(line)
 }else{
  if(verbose){
   if(result.stdout)process.stdout.write(result.stdout)
   if(result.stderr)process.stderr.write(result.stderr)
  }
  console.log('OK · '+file)
 }
}
const total=tests.length,games=new Set(tests.map(t=>t.id)).size
const quantity=(n,word)=>n+' '+word+(n===1?'':'s')
console.log([quantity(games,'juego'),quantity(total,'prueba'),...list?[]:[quantity(total-failed.length,'correcta'),quantity(failed.length,'fallida')]].join(' · '))
if(failed.length){console.error(failed.join('\n'));process.exitCode=1}
