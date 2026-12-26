// node tools/liza-rayos.mjs [archivo HTML] [nombre de la prueba]
import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [file='docs/Liza.html',label='web']=process.argv.slice(2)
assert.match(label,/^[\w-]+$/)
const root='informes/liza/rayos/'+label+'/'
fs.mkdirSync(root,{recursive:true})
const result={sha:createHash('sha256').update(fs.readFileSync(file)).digest('hex'),errors:[],scenes:[]}
const b=await chromium.launch({channel:'chrome'})
const p=await b.newPage({offline:true,viewport:{width:1280,height:720}})
p.on('pageerror',e=>result.errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')result.errors.push(m.text().slice(0,950))})
try{
  await p.addInitScript(()=>{
    window.PERFIL='alto'
    let x=4702
    Math.random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296)
  })
  await p.goto(pathToFileURL(file).href+'#quieto')
  await p.waitForFunction(()=>window.LISTO,null,{timeout:150000})
  result.intersection=await p.evaluate(()=>{
    // Rayos hacia +Z, a espaldas de la cámara convencional. La caja inicial
    // cubre el triángulo más próximo y una cápsula más alejada.
    const data=new Float32Array([
      -1,-1,1,-3, 1,1,5,0, 0,0,0,0, 0,0,0,0,
       0,-.5,4,.25, 0,.5,4,0, 0,0,0,0, 0,1,0,0,
       -1,-1,2,0, 1,-1,2,0, 0,1,2,0, 1,0,0,0,
       3,0,4,.5, 3,0,4,0, 0,0,0,0, 0,0,1,0,
       5,0,4,.5, 5,0,4,0, 0,0,0,0, 1,1,0,4
    ])
    const tex=new THREE.DataTexture(data,4,5,THREE.RGBAFormat,THREE.FloatType)
    tex.needsUpdate=true
    const shader=pass('uniform float uMoja;'+field+trazadoGLSL+`
      void main(){
        int i=int(gl_FragCoord.x);
        vec3 P=vec3(0.),D=vec3(0.,0.,1.);
        if(i==1)P.z=2.5;
        if(i==2)P.x=3.;
        if(i==3)P.x=2.;
        if(i==4)P.z=5.;
        if(i==5)D.z=-1.;
        if(i==6)P.x=5.;
        float t=i==7?1.1:9.;
        vec3 n;vec4 mat;
        bool hit=rtBuscar(P,D,i>=6,t,n,mat);
        gl_FragColor=!hit?vec4(0.):i>=6?vec4(1.):vec4(mat.rgb,t/5.);
      }`,{rtMapa:tex,rtN:5,rtMovil:0})
    const rt=new THREE.WebGLRenderTarget(9,1)
    Post.run(shader,rt)
    const out=new Uint8Array(9*4)
    renderer.readRenderTargetPixels(rt,0,0,9,1,out)
    renderer.setRenderTarget(null)
    rt.dispose();shader.dispose();tex.dispose()
    return Array.from({length:9},(_,i)=>Array.from(out.slice(i*4,i*4+4)))
  })
  console.log('Intersecciones GPU',result.intersection)
  assert.deepEqual(result.intersection.map(x=>x.slice(0,3)),[
    [255,0,0],[0,255,0],[0,0,255],...[0,1,2,3,4].map(()=>[0,0,0]),[255,255,255]])
  for(const [i,d] of [2,1.25,3.5].entries())assert.ok(Math.abs(result.intersection[i][3]/51-d)<.025)
  await p.click('#opt')
  await p.selectOption('#oRT','no')
  assert.equal(await p.evaluate(()=>store.get().opc.trazado),'no')
  await p.selectOption('#oRT','auto')
  await p.screenshot({path:root+'opciones.jpg',quality:94})
  await p.evaluate(()=>{
    Game.show(null);Game.modo='torneo';Game.run=START();Game.lec=null
    Post.grano=0;Opc.sangre=false;input.mode='mouse'
    window.cuadroRT=op=>{
      Opc.trazado=op
      Post.warm=1
      dibujar(1/60)
      return canvas.toDataURL('image/png').split(',')[1]
    }
  })
  for(const [name,weather,i,cam] of [
    ['ocaso','ocaso',6,'combate'],['acero','ocaso',6,'detalle'],
    ['charcos','lluvia',1,'bajo'],['noche','noche',5,'bajo'],
    ['garrote','manana',0,'combate'],['nieve','nieve',4,'combate']
  ]){
    const data=await p.evaluate(async({weather,i,cam})=>{
      Game.st='fight';Game.slow=Game.stop=Game.t=Game.clock=0
      Game.nuevo(RIVALS[i],{...RIVALS[2].gear},i===0?'mellada':'armas',{amb:weather})
      Game.en.zz=1.22
      Game.en.set('guardia');Game.en.next=.96;Game.en.colocar()
      input.keys={};input.h.set(.2,-.25,.42);input.d.set(.1,.6,.8)
      input.mx=.39;input.my=.15
      for(let j=0;j<16;j++)Game.tick(1/60,j*1000/60)
      if(cam!=='combate'){
        Game.pl.group.visible=false
        const e=Game.en.p[1]
        if(cam==='detalle'){
          camera.position.copy(e).add(V(.37,.30,1.35))
          camera.lookAt(e.x,e.y+.14,e.z)
          camera.fov=32
        }else{
          camera.position.set(1.66,.37,3.6)
          camera.lookAt(.04,.46,1.22)
          camera.fov=63
        }
        camera.updateProjectionMatrix()
      }
      // Evitar que el arranque de la sonda o la adaptación de exposición
      // afecten la diferencia. La simulación permanece en el mismo instante.
      Opc.trazado='no';dibujar(0);dibujar(0)
      const antes=cuadroRT('no')
      const fuera=RayosLiza.un.rtN.value
      const ahora=cuadroRT('si'),r=RayosLiza.un,n=r.rtN.value,D=r.rtMapa.value.image.data
      let tri=0,cap=0
      for(let j=0;j<n;j++){
        const a=D[j*16+3]
        if(a===0)tri++
        if(a>0)cap++
        if(a<0&&(-a<=j||-a>n))throw Error('Salto BVH inválido')
      }
      if(!D.subarray(0,n*16).every(Number.isFinite))throw Error('Coordenadas inválidas')
      const rgba=async b64=>{
        const img=new Image()
        img.src='data:image/png;base64,'+b64;await img.decode()
        const sheet=document.createElement('canvas')
        sheet.width=img.width;sheet.height=img.height
        const ctx=sheet.getContext('2d')
        ctx.drawImage(img,0,0)
        return ctx.getImageData(0,0,img.width,img.height).data
      }
      const [x,y]=await Promise.all([rgba(antes),rgba(ahora)])
      let changes=0
      for(let k=0;k<x.length;k+=4)if(Math.abs(x[k]-y[k])+Math.abs(x[k+1]-y[k+1])+Math.abs(x[k+2]-y[k+2])>12)changes++
      return {antes,ahora,fuera,n,tri,cap,changes,gl:renderer.getContext().getError()}
    },{weather,i,cam})
    const {antes,ahora,...stats}=data
    result.scenes.push({name,...stats})
    for(const [tag,pic] of Object.entries({antes,ahora}))fs.writeFileSync(root+name+'-'+tag+'.png',Buffer.from(pic,'base64'))
    console.log(name,stats)
    assert.equal(stats.fuera,0)
    assert.ok(stats.n>100&&stats.cap>50)
    // Micer Odón lleva una maza y en esta toma se oculta al jugador.
    // Los triángulos se reservan a los filos de las espadas.
    if(name==='noche')assert.equal(stats.tri,0)
    else assert.ok(stats.tri>0)
    assert.equal(stats.gl,0)
    assert.ok(stats.changes>30)
  }
  result.perfiles=await p.evaluate(()=>{
    const out={}
    for(const k of ['eco','medio','alto','ultra']){
      perfil(k)
      out[k]=['auto','si','no'].map(v=>{
        Opc.trazado=v;RayosLiza.actualizar()
        return RayosLiza.un.rtN.value>0
      })
    }
    return out
  })
  console.log('Perfiles',result.perfiles)
  result.escala=await p.evaluate(()=>{
    perfil('alto')
    return [[1,'auto'],[.7,'auto'],[.7,'si'],[1,'no']].map(([escala,modo])=>{
      Post.scale=escala;Opc.trazado=modo;RayosLiza.actualizar()
      return RayosLiza.un.rtN.value>0
    })
  })
  assert.deepEqual(result.escala,[true,false,true,false])
  for(const [k,datos] of Object.entries(result.perfiles))assert.deepEqual(datos,[['alto','ultra'].includes(k),true,false])
  assert.deepEqual(result.errors,[])
  result.ok=true
}finally{
  fs.writeFileSync(root+'control.json',JSON.stringify(result,null,2)+'\n')
  if(result.errors.length)console.log(result.errors.slice(0,2))
  await b.close()
}
