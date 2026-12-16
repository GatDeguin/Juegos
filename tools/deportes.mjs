import fs from 'node:fs'
import path from 'node:path'

const read = file => fs.readFileSync(file,'utf8')

// Both sports use the r160 addons and the local pose detector.
export function buildSport({modules,esbuild,pack,name,portable,code,fonts,head,tail,stadium=false,extras=[]}){
  const src = read('src/pose-assets.js')+'\n'+code
  const output = esbuild.buildSync({
    stdin:{contents:src,sourcefile:name+'.js',resolveDir:process.cwd()},
    nodePaths:[path.resolve(modules)],alias:{three:'three-tenis'},
    target:'es2022',format:'esm',bundle:true,write:false,minify:true,charset:'utf8',legalComments:'inline'
  }).outputFiles[0].text
    // Normalizar el espacio en blanco de los shaders incluidos por Three.js.
    .replace(/[ \t]+$/gm,'').replace(/^ +\t+/gm,indent=>indent.replaceAll('\t','  '))
  const faces=[]
  for(const [family,weights] of fonts){
    const key=family.toLowerCase().replace(' ','-')
    for(const weight of weights){
      const file=path.resolve(modules,'@fontsource',key,'files',key+'-latin-'+weight+'-normal.woff2')
      const url='data:font/woff2;base64,'+fs.readFileSync(file).toString('base64')
      faces.push('@font-face{font-family:"'+family+'";font-style:normal;font-weight:'+weight+';src:url('+url+') format("woff2");font-display:swap}')
    }
  }
  head=head.replace('<!--FONTS-->',()=>'<link rel="icon" href="data:,"><style>'+faces.join('')+'</style>')
  tail='<script type="module">'+output.replaceAll('</script','<\\/script')+tail
  const site=head+'<script src="vision/tasks.js"></script>'+tail
  if(/https:\/\/(?:cdn\.jsdelivr|dl\.polyhaven|fonts\.googleapis|fonts\.gstatic|storage\.googleapis)/.test(site))throw Error('Quedaron dependencias remotas en '+name)
  fs.writeFileSync('docs/'+name,site)
  if(pack){
    const data={}
    for(const name of ['models/pose.task','vision/wasm/vision_wasm_internal.js','vision/wasm/vision_wasm_internal.wasm'])data[name]=pack[name]
    for(const file of extras)data[file]=fs.readFileSync('docs/'+file).toString('base64')
    if(stadium)for(const name of fs.readdirSync('docs/tenis')){
      if(/\.(hdr|jpg)$/.test(name))data['tenis/'+name]=fs.readFileSync('docs/tenis/'+name).toString('base64')
    }
    const script='<script>'+read('docs/vision/tasks.js').replaceAll('</script','<\\/script')+'\n</script>'
    const files='<script id="pose-assets" type="application/json">'+JSON.stringify(data)+'</script>'
    fs.writeFileSync(portable,head+script+files+tail)
  }
  console.log(name,Math.round(Buffer.byteLength(site)/1024),'KiB web')
}
