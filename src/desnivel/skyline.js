import {CylinderGeometry,Mesh} from 'three'

// El panorama tiene una escala propia, mucho mayor que el alcance de las
// sombras y la cámara. Sólo se lleva la profundidad al plano lejano. La
// proyección XY, incluso en el reflejo del río, usa su distancia real.
export function valley(material){
  const radius=2600
  const shell=new Mesh(new CylinderGeometry(radius,radius,radius*556/302,160,1,true),material)
  shell.position.set(0,45,-640)
  shell.renderOrder=9
  material.map.offset.set(1.565,-.572)
  const base=material.onBeforeCompile
  material.onBeforeCompile=shader=>{
    base(shader)
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      gl_Position.z=gl_Position.w;
    `)
  }
  return shell
}

// Cúpulas de cobre y agujas de pizarra entre el primer plano y la colina.
// Cada perfil se construye en coordenadas del mundo y se ve desde ambas orillas.
const sandstone=0xe0bf94, bronze=0x77624b, copper=0x41796e, gilt=0xe6af57
function lathe(g,x,y,z,scale,profile,n){
  const at=(i,[radius,h])=>[x+scale*radius*Math.sin(i*2*Math.PI/n),y+scale*h,z+scale*radius*Math.cos(i*2*Math.PI/n)]
  for(let j=1;j<profile.length;j++){
    const a=profile[j-1],b=profile[j]
    for(let i=0;i<n;i++)g.quad('plain',at(i,a),at(i+1,a),at(i+1,b),at(i,b),b[2])
  }
}
function dome(g,x,y,z,scale){
  const ring=(u,v,d,w,h,r,t)=>g.box(x+scale*u,y+v*scale,z+scale*d,w*scale,h*scale,r*scale,t)
  lathe(g,x,y,z,scale,[[4.2,-22],[4.2,-.34,sandstone],[4.6,0,bronze],[4.6,.23,sandstone],
    [4.24,.5,bronze],[4.17,1.8,copper],[3.69,3.1,0x57867e],[2.84,4.21,0x679789],
    [1.65,4.97,copper],[1,5.12,bronze],[1.12,5.4,gilt],[.88,5.57,sandstone],
    [.88,6.87,0x313b38],[1.22,7,bronze],[.8,7.72,copper],[.21,8.14,0x68958a],[.065,9.1,gilt]],24)
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,k=a+.26
    const u=4.16*Math.sin(a),v=4.16*Math.cos(a)
    ring(u,-2.53,v,.41,4.65,.41,0xf1d5ad)
    const pt=(q,h)=>[x+4.21*scale*Math.sin(q),y+h*scale,z+4.21*scale*Math.cos(q)]
    g.quad('plain',pt(k-.102,-4.1),pt(k+.102,-4.1),pt(k+.102,-1.16),pt(k-.102,-1.16),0x2b353f)
    const rib=(a,h,r)=>[x+r*scale*Math.sin(a),y+h*scale,z+r*scale*Math.cos(a)]
    let last=[.26,4.45]
    for(const p of [[1.8,4.22],[3.1,3.74],[4.21,2.9],[5,1.7]]){
      g.quad('plain',rib(a,...last),rib(a+.036,...last),rib(a+.036,...p),rib(a,...p),0x253b35)
      last=p
    }
  }
  for(const dy of [-5.2,-4.71])lathe(g,x,y+dy*scale,z,scale,[[4.38,-.19],[4.38,.1,bronze],[4.1,.3,sandstone]],24)
  ring(0,9,0,.11,2,.11,gilt);ring(0,9.5,0,.84,.12,.12,gilt)
}
function spire(g,x,y,z,k){
  const box=(dx,h,dz,w,H,d,c)=>g.box(x+dx*k,y+h*k,z+dz*k,w*k,H*k,d*k,c)
  box(0,-8,0,4.62,16,4.62,0x998570)
  for(const dy of [-5,-1.1,0])box(0,dy,0,5,.29,5,bronze)
  for(const side of [-1,1]){
    for(const corner of [-1,1]){
      const a=side*2.22,b=corner*2.22
      box(a,-1.9,b,.65,7.5,.65,sandstone)
      lathe(g,x+a*k,y,z+b*k,k,[[.69,1.55],[.035,5.64,0x202836],[.025,6.1,gilt]],6)
    }
    box(side*.78,-2.97,2.36,.87,2.9,.15,0x282730)
    box(2.36,-2.97,side*.78,.15,2.9,.87,0x282730)
  }
  lathe(g,x,y,z,k,[[3,0],[1.24,5.1,0x253143],[1.34,5.44,bronze],[.13,10.74,0x374454],[.023,11.91,gilt]],8)
}
const landmarks=[
  [84,31,164,1.14],[193,19,125,.91],[263,-9,118,.82],[357,-24,99,1.09],
  [462,-26,90,.77],[556,-26,69,1.03],[689,-26,61,1.09],[820,-21,34,1.16],
  [895,102,26,1.38],[1016,98,19,1.18],[1170,105,19,1.04],[1290,91,17,.96]
]
export function skyline(g){
  for(const [s,x,y,k] of landmarks)dome(g,x,y,-s,k)
  for(const [s,x,y,k] of [[120,-34,151,.9],[368,52,107,.78],[590,46,71,.71],[685,36,59,.84],[855,-32,40,.97],[973,111,16,1.23],[1225,96,21,1.03]]){
    spire(g,x,y,-s,k);spire(g,x+8*k,y,-s-2*k,k)
  }
}
