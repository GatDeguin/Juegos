import * as T from 'three'
import {Sculpt,tint,TAU} from './geometry.js'
import {swell} from './surface.js'

// A small diver-down pennant fastened to the guide line, solved in the frame of the line.
function pennant(material){
  const cols=19,rows=12,step=.067
  const pos=[],history=[],links=[],g=new Sculpt()
  g.patch(cols,rows,(u,v,i,j)=>{
    const k=pos.length
    const p=new T.Vector3(i*step,-j*step,.08*Math.sin(u*5))
    pos.push(p);history.push(p.clone())
    if(i)links.push([k,k-1,step])
    if(j)links.push([k,k-cols-1,step])
    if(i&&j){
      links.push([k,k-cols-2,Math.SQRT2*step],[k-1,k-cols-1,Math.SQRT2*step])
    }
    if(i>1)links.push([k,k-2,step*2])
    return [p.x,p.y,p.z,tint(Math.abs(u-v)<.146?0xfff4de:0xf33816)]
  },false)
  const geo=g.build(),cloth=new T.Mesh(geo,material)
  const v=new T.Vector3(),delta=new T.Vector3()
  function integrate(t,lift){
    for(let k=0;k<pos.length;k++){
      if(k%(cols+1)===0)continue
      const p=pos[k]
      v.subVectors(p,history[k]).multiplyScalar(.923)
      history[k].copy(p)
      const phase=4*t-5*p.x+1.8*p.y
      v.x+=.00093
      v.y+=.00023*Math.cos(phase)-.00042-lift*.0003
      v.z+=.0024*Math.sin(phase)+.00055*Math.sin(phase*1.65)
      p.add(v)
    }
    for(let pass=0;pass<5;pass++)for(const [a,b,rest] of links){
      delta.subVectors(pos[a],pos[b])
      const fixA=a%(cols+1)===0,fixB=b%(cols+1)===0
      delta.multiplyScalar((1-rest/Math.max(1e-6,delta.length()))*(fixA||fixB?1:.5))
      if(!fixA)pos[a].sub(delta)
      if(!fixB)pos[b].add(delta)
    }
  }
  function update(t,lift,steps){
    for(let i=0;i<steps;i++)integrate(t-(steps-i)/60,lift)
    const vertices=geo.attributes.position
    pos.forEach((p,i)=>vertices.setXYZ(i,p.x,p.y,p.z))
    vertices.needsUpdate=true
    geo.computeVertexNormals()
  }
  return {cloth,update}
}

function floatModel(){
  const g=new Sculpt()
  g.patch(40,20,(s,t)=>{
    const r=.43+.18*Math.cos(t*TAU)
    const paint=s*8%1<.23?0xfff5d2:0xff4616
    return [Math.cos(s*TAU)*r,.19*Math.sin(t*TAU),Math.sin(s*TAU)*r,tint(paint)]
  })
  g.tube([[0,-.42,0,.035],[0,.42,0,.035]],tint(0xe0d59e))
  g.oval(0,-.18,0,.21,.19,.21,tint(0xff5313))
  return g.build()
}

export function markers(scene,make){
  const material=make('MARKER'),shape=floatModel()
  const cord=new Sculpt()
  cord.tube(Array.from({length:33},(_,i)=>[0,i/32,0,.012]),
    (t,s,i)=>tint((i+Math.floor(s*6))%3===0?0x88714a:0xbba773),6)
  const line=cord.build(),vertices=line.attributes.position
  let previous=0,remainder=0
  // Measured in metres down the route. Flags and cords stay outside the swim corridor.
  const sites=[22,77,126,185,236,284,354].map((z,i)=>{
    const buoy=new T.Mesh(shape,material),rope=new T.Mesh(line.clone(),material)
    const {cloth,update}=pennant(material)
    const side=i%2?1:-1
    cloth.rotation.y=side<0?Math.PI-.32:-.32
    const station=new T.Group()
    station.add(rope,buoy,cloth)
    scene.add(station)
    return {station,cloth,buoy,rope,update,side,z,y:null,vy:0}
  })
  return (t,distance,level)=>{
    remainder+=Math.max(0,Math.min(.12,t-previous))
    const steps=Math.floor(remainder*60)
    remainder-=steps/60
    previous=t
    for(const a of sites){
      const dz=distance-a.z
      a.station.visible=dz> -33&&dz<3
      if(!a.station.visible){a.y=null;continue}
      const x=a.side*5.29
      a.station.position.set(x,0,dz)
      const water=level+swell(x,-a.z,t)
      if(a.y===null||!t){
        a.y=water
        a.vy=0
      }
      for(let i=0;i<steps;i++){
        // Archimedes' force, weight and hydrodynamic drag on a half-submerged float.
        const submerged=T.MathUtils.clamp(.5+(water-a.y)/.38,0,1)
        a.vy+=(9.81*(submerged*2-1)-4.8*a.vy)/60
        a.y+=a.vy/60
      }
      a.buoy.position.y=a.y
      a.buoy.rotation.z=(swell(x+.38,-a.z,t)-swell(x-.38,-a.z,t))/.76
      a.rope.position.y=-4.95
      a.rope.scale.y=a.y+4.91
      // The bottom anchor is fixed. Tension and the current bow the line below the float.
      const attr=a.rope.geometry.attributes.position
      const sway=(.7+.21*Math.sin(.96*t+a.z))*a.side
      for(let i=0;i<attr.count;i++){
        const v=vertices.getY(i),bow=Math.sin(v*Math.PI)
        attr.setXYZ(i,vertices.getX(i)+sway*bow,v,
          vertices.getZ(i)+bow*(.27+.1*Math.sin(v*5.-1.31*t)))
      }
      attr.needsUpdate=true
      const y=2.6+(a.y-level)*.32
      const v=(y+4.95)/(a.y+4.91),bow=Math.sin(v*Math.PI)
      a.cloth.position.set(sway*bow,y,bow*(.27+.1*Math.sin(v*5.-1.31*t)))
      a.cloth.scale.setScalar(.83)
      a.cloth.rotation.z=-a.side*sway*Math.PI*Math.cos(v*Math.PI)/(a.y+4.91)
      a.update(t,a.vy,steps)
    }
  }
}
