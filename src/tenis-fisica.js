// Metros, segundos y radianes. El pronóstico trabaja sobre copias y comparte
// el mismo integrador y las mismas superficies de contacto con la partida.
export function advanceWind(w,dt) {
  w.time+=dt
  w.dir+=Math.sin(w.time*.05)*dt*.04
  const g=w.base*(1+.3*Math.sin(w.time*.6)+.15*Math.sin(w.time*1.7+1))
  w.mag=g;w.x=Math.cos(w.dir)*g;w.z=Math.sin(w.dir)*g
}

// Respuesta del encordado en coordenadas de la cara. Una fracción del giro
// entrante persiste en el espacio después de invertir el sentido del tiro.
// El impacto lejos del eje excita más torsión y deja menos energía de salida.
export function stringResponse(plane,ball,side,v,top,slice){
  const u=(plane?.u||0)/.119,w=(plane?.v||0)/.163
  const loss=Math.min(.23,.185*u*u+.096*w*w)
  const grip=.068+loss*.56
  const incoming=-side*ball.wx
  return {
    speed:v*(1-loss),
    top:top*(1-grip)+Math.max(-340,Math.min(340,incoming))*grip,
    slice:slice*(1-grip)+ball.wy*grip-32*u*side
  }
}

export function ballPhysics({radius:R,gravity:g,halfLength,halfWidth,netH,surface,wind,dt}){
  const cord=.01, reach=R+cord
  // Pelota nueva. Masa de referencia en kg y densidad del aire en kg/m³.
  // C_D medio de Cross y Lindsey, https://twu.tennis-warehouse.com/learning_center/aerodynamics2.php
  const mass=.0577,rho=1.21,area=Math.PI*R*R,dragFactor=.507*.5*rho*area/mass
  // Aceleración en el punto medio. Se reutilizan estos escalares también en
  // las muchas trayectorias candidatas que se prueban al decidir un golpe.
  let ax,ay,az,decay
  function forces(x,y,z,wx,wy,wz){
    const v=Math.sqrt(x*x+y*y+z*z)
    const mx=wy*z-wz*y,my=wz*x-wx*z,mz=wx*y-wy*x
    // Sólo el giro transversal participa de la sustentación. Un giro
    // sobre el eje de vuelo no reduce el efecto del liftado lateral.
    const ratio=R*Math.sqrt(mx*mx+my*my+mz*mz)/(v*v+.01)
    const drag=v*dragFactor
    const lift=.00112/(1+.75*ratio)
    ax=lift*mx-drag*x
    ay=lift*my-drag*y-g
    az=lift*mz-drag*z
    decay=.05+.0018*v
  }
  function prepare(s,h,air){
    const x=s.vx-air.x,y=s.vy,z=s.vz-air.z,k=.5*h
    forces(x,y,z,s.wx,s.wy,s.wz)
    const spin=1-k*decay
    forces(x+k*ax,y+k*ay,z+k*az,s.wx*spin,s.wy*spin,s.wz*spin)
  }
  function advance(s,h,rotate){
    s.x+=h*(s.vx+.5*ax*h);s.y+=h*(s.vy+.5*ay*h);s.z+=h*(s.vz+.5*az*h)
    s.vx+=h*ax;s.vy+=h*ay;s.vz+=h*az
    const d=h*decay,fade=1-d*(1-.5*d)
    if(rotate)rotate(s.wx,s.wy,s.wz,h*.5*(1+fade))
    s.wx*=fade;s.wy*=fade;s.wz*=fade
  }
  // Primera raíz descendente de la parábola. Para un pique rasante
  // la raíz racionalizada evita restar dos números casi iguales.
  function downTime(y,v,a,h){
    if(y+h*(v+.5*a*h)>0||v+h*a>=0)return Infinity
    if(y<=0&&v<=0)return 0
    const speed=Math.sqrt(Math.max(0,v*v-2*a*y))
    return Math.min(h,v>0?-(speed+v)/a:2*y/(speed-v))
  }
  function land(s){
    const c=surface(),impact=s.imp=Math.max(0,-s.vy)
    s.y=R;s.rolling=impact<.46
    const e=s.rolling?0:Math.max(.56,Math.min(.86,c.restitution-.0058*impact))
    // Esfera hueca, I = 2/3 m R². El impulso de Coulomb se satura al
    // cancelar el deslizamiento. Aun en un roce bajo se conserva el giro.
    const sx=s.slideX=s.vx+s.wz*R,sz=s.slideZ=s.vz-s.wx*R
    const slip=Math.hypot(sx,sz)
    const f=Math.min(.4,c.friction*(1+e)*impact/Math.max(slip,1e-8))
    s.shear=f*slip
    s.vx-=sx*f;s.vz-=sz*f;s.vy=impact*e
    const loss=1-Math.min(.035,.0035*impact)
    s.wx=(s.wx+sz*f*1.5/R)*loss;s.wz=(s.wz-sx*f*1.5/R)*loss
    s.wy*=1-Math.min(.36,impact*c.friction*.067)
  }
  function ground(s,h,rotate){
    const c=surface(),sx=s.vx+s.wz*R,sz=s.vz-s.wx*R
    const slip=Math.hypot(sx,sz),grip=c.friction*g
    const skid=Math.min(h,.4*slip/grip),f=slip>0?Math.min(.4,grip*skid/slip):0
    const vx=s.vx,vz=s.vz,wx=s.wx,wy=s.wy,wz=s.wz
    s.vx-=sx*f;s.vz-=sz*f
    s.wx+=sz*f*1.5/R;s.wz-=sx*f*1.5/R
    s.x+=.5*(vx+s.vx)*skid;s.z+=.5*(vz+s.vz)*skid
    s.wy*=Math.exp(-4*skid)
    if(rotate&&skid)rotate(wx+s.wx,wy+s.wy,wz+s.wz,.5*skid)
    if(h<=skid)return
    const speed=Math.hypot(s.vx,s.vz),t=Math.min(h-skid,speed/c.roll)
    const k=speed>0?Math.max(0,1-c.roll*t/speed):0
    const travel=.5*(1+k)*t
    s.x+=s.vx*travel;s.z+=s.vz*travel
    const fade=Math.exp(-4*(h-skid))
    if(rotate)rotate(s.wx*travel,s.wy*(1-fade)*.25,s.wz*travel,1)
    s.vx*=k;s.vz*=k;s.wx=s.vz/R;s.wz=-s.vx/R;s.wy*=fade
  }

  // Barrido contra el paño y la corona redondeada del cable. El radio de la
  // pelota expande ambos obstáculos. También detecta una caída sobre la red.
  function netTime(s,h){
    const dz=h*(s.vz+.5*h*az)
    if(Math.abs(s.z)>reach+Math.abs(dz)||Math.abs(s.x)>6.42+Math.abs(s.vx)*h)return Infinity
    const side=Math.sign(s.z)||-Math.sign(s.vz)
    const panel=downTime(Math.abs(s.z)-R,s.vz*side,az*side,h)
    if(panel<=h){
      const x=s.x+panel*(s.vx+.5*ax*panel)
      if(Math.abs(x)<6.42&&s.y+panel*(s.vy+.5*ay*panel)<=netH(x)-cord)return panel
    }
    const y=s.y-netH(s.x)+cord
    const dy=h*(s.vy+.5*ay*h)+netH(s.x)-netH(s.x+h*(s.vx+.5*ax*h))
    if(y+Math.min(0,dy)>reach||y+Math.max(0,dy)<0)return Infinity
    const b=y*dy+s.z*dz,c=y*y+s.z*s.z-reach*reach
    if(b>=0)return Infinity
    const disc=b*b-(dy*dy+dz*dz)*c
    if(disc<0)return Infinity
    const t=h*Math.max(0,c/(Math.sqrt(disc)-b))
    if(t>h||Math.abs(s.x+t*(s.vx+.5*t*ax))>=6.42)return Infinity
    return t
  }
  function touchNet(s){
    const y=s.y-netH(s.x)+cord
    if(y<=0){
      s.z=(Math.sign(s.z)||-Math.sign(s.vz))*(R+.00001)
      s.vz*=-.095;s.vx*=.32;s.vy*=.26;s.wx*=.17;s.wy*=.23;s.wz*=.17
      return 2
    }
    // La normal desvía la pelota. El par tangencial depende del lado
    // de entrada y del efecto, sin un empujón vertical de magnitud fija.
    const d=Math.hypot(y,s.z),ny=y/d,nz=s.z/d
    const speed=Math.min(0,s.vy*ny+s.vz*nz)
    const tx=s.vx+R*(ny*s.wz-nz*s.wy),tt=nz*s.vy-ny*s.vz+R*s.wx
    const j=-1.19*speed
    const f=Math.min(.4,.29*j/Math.max(1e-8,Math.hypot(tx,tt)))
    s.vx-=f*tx;s.vy+=ny*j-nz*f*tt;s.vz+=nz*j+ny*f*tt
    s.wx-=1.5*f*tt/R;s.wy+=1.5*nz*f*tx/R;s.wz-=1.5*ny*f*tx/R
    // La cinta cede y absorbe parte del impulso normal de los saques.
    const relief=Math.min(1,6/Math.max(6,s.vy))
    s.vy*=relief
    const inward=Math.min(0,s.vy*ny+s.vz*nz)
    s.vy-=inward*ny;s.vz-=inward*nz
    s.y=netH(s.x)-cord+ny*(reach+.00005);s.z=nz*(reach+.00005)
    return 3
  }
  function stepB(s,h,air=wind,rotate){
    s.remaining=0
    if(s.rolling)ground(s,h,rotate)
    else{
      prepare(s,h,air)
      const floor=downTime(s.y-R,s.vy,ay,h),net=netTime(s,h)
      const t=Math.min(floor,net,h)
      advance(s,t,rotate)
      s.remaining=h-t
      if(net<floor&&net<=h)return touchNet(s)
      if(floor<=h){land(s);return 1}
    }
    if(Math.abs(s.z)>halfLength+6.2&&s.z*s.vz>0){s.vz*=-.35;s.vx*=.6;return 4}
    if(Math.abs(s.x)>halfWidth+4.3&&s.x*s.vx>0){s.vx*=-.35;s.vz*=.6;return 4}
    return 0
  }

  const sim={},forecast={}
  function simLand(x,y,z,vx,vy,vz,w,out){
    const s=Object.assign(sim,{x,y,z,vx,vy,vz,wx:w.x,wy:w.y,wz:w.z})
    const air=Object.assign(forecast,wind)
    let clear=99
    for(let i=0;i<1440;i++){
      if(air.base)advanceWind(air,dt)
      prepare(s,dt,air)
      const floor=downTime(s.y-R,s.vy,ay,dt),h=Math.min(dt,floor)
      if(s.z*(s.z+h*(s.vz+.5*h*az))<=0&&s.z!==0){
        const side=Math.sign(s.z),t=downTime(Math.abs(s.z),side*s.vz,side*az,h)
        if(t<=h)clear=s.y+t*(s.vy+.5*ay*t)-netH(s.x+t*(s.vx+.5*ax*t))
      }
      advance(s,h)
      if(floor<=dt)break
    }
    out.x=s.x;out.z=s.z;out.clear=clear;return out
  }
  return {stepB,simLand}
}
