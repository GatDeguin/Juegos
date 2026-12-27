// Corre sobre los modelos actuales y las ramas reales de stadiumFill.
// No publica la compilación, no abre webcam y no ejecuta la lógica del partido.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildSync} from 'esbuild'
import {chromium} from 'playwright'
import {makeSquad,athleteBind} from '../src/tiro-personas.js'
import indices from '../src/tiro-indices.js'

const src=readFileSync('tiro-libre.html','utf8').replaceAll('\r\n','\n')
const section=(a,b)=>{
 const i=src.indexOf(a),j=src.indexOf(b,i)
 assert.ok(i>=0&&j>i,a)
 return src.slice(i,j)
}
const declaration=name=>section('const '+name+'=',';\n')+';'
const parts=Object.values(makeSquad(athleteBind()))
for(const {variant,head,body,upper,digits} of parts){
 for(const [name,geometry] of Object.entries({head,body,upper})){
  const data=indices[variant][name]
  assert.equal(data.vertices,geometry.attributes.position.count)
  assert.equal(data.original,geometry.index.count)
  for(const attr of [...Object.values(geometry.attributes),...Object.values(geometry.morphAttributes).flat()])
   assert.ok(attr.array.every(Number.isFinite))
 }
 for(const m of [upper,body]){
  assert.equal(m.morphAttributes.position.length,m.morphAttributes.normal.length)
  for(const n of m.morphAttributes.normal)assert.ok(n.array.some(Math.abs))
 }
 const hair=head.groups.find(g=>g.materialIndex===6),ids=head.index.array.subarray(hair.start,hair.start+hair.count)
 assert.ok(ids.some(i=>head.attributes.ink.getX(i)>.65))
 assert.ok(ids.some(i=>head.attributes.ink.getZ(i)>.8))
 assert.equal(digits.length,10)
 assert.ok(digits.every(f=>f.length===4))
}
console.log('Topología compatible con los índices de las nueve variantes')
const sample=`
import * as THREE from 'three'
import {athlete,athleteBind,iris,dentition,studs} from './src/tiro-personas.js'
const V=(...args)=>new THREE.Vector3(...args)
const ease=t=>t*t*(3-2*t),lerp=(a,b,t)=>a+t*(b-a)
let faceAtlas
const RIGS=[],ballMesh={},netMat={},paintM={},probes={inject(){}},indirectSky=()=>{}
const surface={ad:{value:V(.4,.3,.6)},adRight:{value:V(.3,.5,.4)},sun:{value:1},wet:{value:0},rain:{value:0}}
const bounceSky={value:V(.21,.31,.41)},wetShine={value:0}
${section('function canvas(w,h,draw)','// pasto natural')}
${section('const clothN=','// pelota con')}
${section('function shirtTex(','// ---------- materiales')}
${['fabric','skinM','hairM','bootM'].map(declaration).join('\n')}
${section('function stadiumFill(m)','\n}\n')+'\n}'}
window.renderModel=async data=>{
 faceAtlas=await new THREE.TextureLoader().loadAsync(data)
 faceAtlas.colorSpace=THREE.SRGBColorSpace
 const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 r.setSize(540,620)
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(38,540/620,.01,60)
 scene.background=new THREE.Color(0x344049)
 const light=new THREE.DirectionalLight(0xffe0bd,3.1)
 scene.add(light,new THREE.HemisphereLight(0xdbeaff,0x73965c,1.31))
 const samples=[]
 for(const variant of [0,2]){
  const {body,head,upper}=athlete(athleteBind(),{variant,g:variant?.94:1})
  const cloth=fabric(0,shirtTex('#ffffff','#7fc4e5',String(10+variant),'#112233'))
  const skin=skinM(variant?0x915532:0xc98d66),face=skin.clone()
  face.userData.face=variant?7:0
  cloth.map.wrapS=THREE.RepeatWrapping
  const materials=[cloth,fabric(0x85b8da),fabric(0x131822),skin,fabric(0xc8efff),bootM(0x333538),hairM(0x311b10),skin,iris,dentition,studs,fabric(0xffab35)]
  RIGS.push({kit:{hair:materials[6],skin,shirt:cloth,sleeve:materials[1]}})
  for(const mat of [...materials.slice(0,8),materials[11],face]){
   mat.vertexColors=true;mat.side=THREE.DoubleSide;stadiumFill(mat)
  }
  const group=new THREE.Group()
  const bones=Array.from({length:50},()=>new THREE.Bone()),skel=new THREE.Skeleton(bones)
  const meshes=[body,upper,head].map(geo=>{
   const palette=materials.slice()
   if(geo===head)palette[3]=face
   const m=new THREE.SkinnedMesh(geo,palette)
   m.frustumCulled=false;group.add(m);m.bind(skel);return m
  })
  scene.add(group)
  const view=(name,x,y,z,load)=>{
   const torso=new THREE.Matrix4().makeRotationY(load*.28)
   for(const id of [1,2,9,10,11,12,13,14,15,16,17,18,19])bones[id].matrixWorld.copy(torso)
   for(let k=20;k<50;k++)bones[k].matrixWorld.copy(torso)
   camera.position.set(x,y,z);camera.lookAt(0,y,0)
   light.position.set(load?-1.1:.6,.92,z<0?-.8:1)
   meshes[0].morphTargetInfluences[0]=load
   meshes[1].morphTargetInfluences[0]=load
   meshes[1].morphTargetInfluences[2]=load
   r.render(scene,camera)
   const gl=r.getContext()
   samples.push({variant,name,draws:r.info.render.calls,triangles:r.info.render.triangles,error:gl.getError(),img:r.domElement.toDataURL('image/jpeg',.9)})
  }
  view('nuca',.14,1.58,.55,0)
  view('frente',-.3,1.51,-.82,.85)
  view('mano',1,.971,.54,.65)
  view('espalda',-.36,1.144,1.31,.91)
  view('lejos',1.2,.97,-7,.63)
  scene.remove(group)
 }
 r.dispose()
 return samples
}
`
const script=buildSync({stdin:{contents:sample,resolveDir:process.cwd()},bundle:true,write:false,target:'es2022'}).outputFiles[0].text
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({offline:true,permissions:[]}),errors=[]
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900))})
 page.on('pageerror',e=>errors.push(e.message))
 await page.addScriptTag({content:script})
 const data='data:image/png;base64,'+readFileSync('docs/tenis/retratos-tl.png','base64')
 const shots=await page.evaluate(data=>renderModel(data),data)
 assert.deepEqual(errors,[])
 assert.equal(shots.length,10)
 for(const {variant,name,draws,triangles,error,img} of shots){
  assert.ok(draws>0&&triangles>75000&&error===0&&img.length>4000)
  if(process.env.TIRO_TEST_PREFIX)writeFileSync(process.env.TIRO_TEST_PREFIX+'-'+variant+'-'+name+'.jpg',Buffer.from(img.split(',')[1],'base64'))
 }
 console.log('Diez vistas del modelo con dos luces, sin errores WebGL',shots[0].draws,shots[0].triangles)
}finally{await browser.close()}
