import fs from 'node:fs'
import path from 'node:path'

const read = file => fs.readFileSync(file,'utf8')
const addons = ['objects/Sky','postprocessing/EffectComposer','postprocessing/RenderPass',
  'postprocessing/UnrealBloomPass','postprocessing/OutputPass','postprocessing/GTAOPass',
  'loaders/RGBELoader','postprocessing/ShaderPass']

// Preserve Tenis.html as supplied. Bundle r160 separately from the other games' r180.
export function buildTennis({modules,esbuild,pack}) {
  const original = read('Tenis.html').replaceAll('\r\n','\n')
  const marker = '<script type="module">'
  const begin = original.indexOf(marker)
  const end = original.indexOf('</script>',begin)
  if (begin<0 || end<0) throw Error('No se encontró el módulo de Tenis')
  let code = original.slice(begin+marker.length,end)
  function swap(from,to) {
    const updated=code.replace(from,()=>to)
    if(updated===code)throw Error('Cambió el cargador de Tenis. Revisar '+from)
    code=updated
  }
  swap(/let THREE,Sky,[\s\S]*?(?=try\{await Promise.race\(\[document.fonts.ready)/,'')
  swap(/^const MODEL=.*;$/m,'')
  swap(/^const MP=.*;$/m,'')
  swap(/const PH='[^']+',TL=/,'const TL=')
  swap("TL.load(PH+id+'/'+id+'_'+k+'_1k.jpg',","TL.load(asset('tenis/'+id+'_'+k+'_1k.jpg'),")
  swap(/rgbe\.load\(`https:[^`]+`,/,"rgbe.load(asset('tenis/'+id+'.hdr'),")
  swap(/const \{FilesetResolver,PoseLandmarker\}=await import\(MP[^\n]+/,
    'const {PoseLandmarker}=window.vision;const fs=await poseFiles();')
  swap('modelAssetPath:MODEL',"modelAssetPath:asset('models/pose.task')")
  swap("}catch(e){setStatus('No se pudo cargar el detector:",
    "}catch(e){video.srcObject?.getTracks().forEach(track=>track.stop());video.srcObject=null;setStatus('No se pudo cargar el detector:")
  // The backswing can exceed arm reach. Anchor the handle to the solved palm
  // during the toss. Keep the gameplay target, timings and hit detection intact.
  swap('poseRig(p.rig,v,G1,free);',`poseRig(p.rig,v,G1,free);
    if(S.toss?.p===p){
      const R=p.rig, side=R.hand==='right'?'R':'L', wrist=R.A.bi['wrist.'+side];
      G1.copy(R.A.grip[side].c).sub(R.A.B[wrist].h).applyQuaternion(R.Wq[wrist])
        .add(R.P[wrist]).applyMatrix4(R.g.matrixWorld);
      HD.set(0,.5,0).applyQuaternion(p.racket.quaternion).add(G1);
      p.racket.position.copy(HD);
    }`)
  swap('Cielo procedural','Cielo procedural de respaldo')
  swap('no se pudo descargar el HDRI','no se pudo cargar el HDRI')
  swap('else{hdr=null;scene.backgroundIntensity=1;', "else{$('#skyMsg').classList.add('hide');hdr=null;scene.backgroundIntensity=1;")
  const imports = ["import * as THREE from 'three'"]
  for(const module of addons) imports.push("import {"+path.basename(module)+"} from 'three/addons/"+module+".js'")
  const src = [...imports,read('src/tenis-assets.js'),code].join('\n')
  const output = esbuild.buildSync({
    stdin:{contents:src,sourcefile:'Tenis.js',resolveDir:process.cwd()},
    nodePaths:[path.resolve(modules)],alias:{three:'three-tenis'},
    target:'es2022',format:'esm',bundle:true,write:false,minify:true,charset:'utf8',legalComments:'inline'
  }).outputFiles[0].text
  const faces=[]
  for(const [family,weights] of [['Barlow',[400,600]],['Barlow Condensed',[600,700,800]]]){
    const key=family.toLowerCase().replace(' ','-')
    for(const weight of weights){
      const file=path.resolve(modules,'@fontsource',key,'files',key+'-latin-'+weight+'-normal.woff2')
      const url='data:font/woff2;base64,'+fs.readFileSync(file).toString('base64')
      faces.push('@font-face{font-family:"'+family+'";font-style:normal;font-weight:'+weight+';src:url('+url+') format("woff2");font-display:swap}')
    }
  }
  const head=original.slice(0,begin)
    .replace(/<link rel="preconnect"[\s\S]*?<\/script>/,()=>'<link rel="icon" href="data:,"><style>'+faces.join('')+'</style>')
    .replace('#tag0{left:2vw;', '#tag0{right:calc(50% + 2vw);')
    .replace('#hint:empty{', `body:has(#split:not(.hide)) #hint{bottom:calc(4vh + clamp(29px,3.4vw,53px))}
body:has(#menu:not(.hide)) #photoBtn{display:none}
#hint:empty{`)
    .replace('Descargando cielo HDRI…','Cargando cielo HDRI…')
  const tail=marker+output.replaceAll('</script','<\\/script')+original.slice(end)
  const site=head+'<script src="vision/tasks.js"></script>'+tail
  if(/https:\/\/(?:cdn\.jsdelivr|dl\.polyhaven|fonts\.googleapis|storage\.googleapis)/.test(site))throw Error('Quedaron dependencias remotas en Tenis')
  fs.writeFileSync('docs/Tenis.html',site)
  if(pack){
    const data={}
    for(const name of ['models/pose.task','vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm'])data[name]=pack[name]
    for(const name of fs.readdirSync('docs/tenis')){
      if(/\.(hdr|jpg)$/.test(name))data['tenis/'+name]=fs.readFileSync('docs/tenis/'+name).toString('base64')
    }
    const script='<script>'+read('docs/vision/tasks.js').replaceAll('</script','<\\/script')+'\n</script>'
    const files='<script id="tenis-assets" type="application/json">'+JSON.stringify(data)+'</script>'
    fs.writeFileSync('Tenis-Offline.html',head+script+files+tail)
  }
  console.log('Tenis.html',Math.round(Buffer.byteLength(site)/1024),'KiB web')
}
