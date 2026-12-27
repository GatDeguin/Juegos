// Cada perfil corresponde a una persona local, incluso al cambiar de lado en versus.
const key='tenis.pov.perfiles.v1'
const colors={
  Coral:0xff5a3c,Cielo:0x38d1ff,Marfil:0xf7f5ec,Tinta:0x182841,
  Jade:0x00ae88,Uva:0x8246bd,Sol:0xf5b032,Frambuesa:0xe82571
}
const skin={Porcelana:0xffffff,Clara:0xf6e6da,Dorada:0xeed2bd,Bronce:0xdcb79c,Cobre:0xb98a6a,Oscura:0x825842}
const hair={Negro:0x211c1c,Castaño:0x53311e,Cobrizo:0x9c4424,Rubio:0xe2b16b,Plata:0xb5b6b3}
const fields=[
  ['sex','Modelo',{Masculino:'m',Femenino:'f'}],
  ['face','Rostro',{'01':0,'02':1,'03':2,'04':3}],
  ['style','Pelo',{Corto:'short',Rodete:'bun',Cola:'tail'}],
  ['hand','Mano',{Diestra:'right',Zurda:'left'}],
  ['pattern','Diseño',{Liso:0,Franja:1,Degradado:2}],
  ['skin','Piel',skin],['hair','Cabello',hair],
  ['color','Remera',colors],['bottom','Prenda inferior',colors],
  ['trim','Gorra y detalles',colors],['frame','Raqueta',colors]
]
const defaults=i=>({name:'',face:i?1:0,sex:i?'f':'m',hand:'right',style:i?'tail':'short',pattern:i?2:1,
  color:i?colors.Cielo:colors.Coral,bottom:i?colors.Marfil:colors.Tinta,skin:i?skin.Dorada:skin.Clara,
  hair:i?hair.Castaño:hair.Negro,trim:i?colors.Tinta:colors.Marfil,frame:i?colors.Cielo:colors.Coral})
const clean=v=>typeof v==='string'?v.replace(/[^\p{L}\p{M}\p{N} .’-]/gu,'').trim().slice(0,12):''
const profiles=[defaults(0),defaults(1)]
try{
  const saved=JSON.parse(localStorage.getItem(key))
  profiles.forEach((p,i)=>{
    if(!saved?.[i])return
    p.name=clean(saved[i].name)
    for(const [k,,choices] of fields)if(Object.values(choices).includes(saved[i][k]))p[k]=saved[i][k]
  })
}catch{}
export function profile(i){return profiles[i]}
export const hex=n=>'#'+n.toString(16).padStart(6,'0')

export function makeLocker({T,renderer,scene,make,dispose,pose,state,reduced,commit,click}){
  const $=id=>document.getElementById(id)
  const modal=$('locker'),name=$('nick'),slot=$('modelStage'),stage=new T.Scene()
  const cam=new T.PerspectiveCamera(28,1,.1,15),root=new T.Group()
  const backdrop=document.createElement('canvas')
  backdrop.width=512;backdrop.height=768
  const ctx=backdrop.getContext('2d'),sky=ctx.createRadialGradient(206,330,35,256,380,460)
  sky.addColorStop(0,'#397488');sky.addColorStop(.66,'#163952');sky.addColorStop(1,'#091931')
  ctx.fillStyle=sky;ctx.fillRect(0,0,512,768)
  stage.background=new T.CanvasTexture(backdrop);stage.background.colorSpace=T.SRGBColorSpace
  const keyLight=new T.DirectionalLight(0xfff1df,2.8),rim=new T.DirectionalLight(0x9adfff,4.4)
  keyLight.position.set(3.5,3,3.2);rim.position.set(-3,2,-3.2)
  stage.add(root,keyLight,rim,new T.HemisphereLight(0xfffaff,0x97bedc,.52))
  let draft,player,index=0,angle=0,zoom=0,down=null
  const values=new Map()
  function refresh(){
    const p=draft[index]
    for(const [b,[k,v]] of values){
      const selected=k==='slot'?v===index:p[k]===v
      b.classList.toggle('on',selected);b.setAttribute('aria-pressed',selected)
    }
    name.value=p.name;name.placeholder='Jugador '+(index+1)
    if(player)dispose(player)
    player=make({...p})
    root.add(player.rig.g,player.racket,...player.rig.parts)
  }
  function row(k,label,choices,target){
    const group=document.createElement('div'),box=document.createElement('div')
    const swatch=[colors,skin,hair].includes(choices)
    group.className=swatch?'palette':''
    if(label){
      const title=document.createElement('span')
      title.textContent=label;group.append(title)
    }
    box.className=swatch?'swatches':'seg'
    box.setAttribute('role','group');box.setAttribute('aria-label',label||'Perfil')
    for(const [text,v] of Object.entries(choices)){
      const b=document.createElement('button')
      b.type='button';b.className='hb';b.dataset.option=k
      if(swatch){b.style.setProperty('--dye',hex(v));b.title=text;b.setAttribute('aria-label',text)}
      else b.textContent=text
      b.onclick=()=>{
        if(k==='slot')index=v
        else draft[index][k]=v
        click();refresh()
      }
      values.set(b,[k,v]);box.append(b)
    }
    group.append(box);if(k==='slot')target.prepend(group);else target.append(group)
  }
  row('slot','',{'Jugador 1':0,'Jugador 2':1},$('modelSlot'))
  for(const field of fields)row(...field,$('modelOpts'))
  function summary(){
    $('avatarBtn').style.setProperty('--kit1',hex(profiles[0].color))
    $('avatarBtn').style.setProperty('--kit2',hex(profiles[1].color))
    $('kitNames').textContent=profiles.map((p,i)=>p.name||'J'+(i+1)).join('  /  ')
    for(const [i,p] of profiles.entries()){
      state['hand'+i]=p.hand
      document.querySelectorAll('[data-k="hand'+i+'"] button').forEach(b=>{
        const on=p.hand===b.dataset.v
        b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)
      })
    }
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify(profiles))}
    catch{$('kitNames').textContent='Solo esta sesión'}
  }
  function close(apply){
    if(!draft)return
    if(apply){
      profiles.splice(0,2,...draft);summary();save()
    }
    draft=null;dispose(player);player=null;modal.classList.add('hide')
    $('menu').inert=false;$('menu').classList.remove('hide')
    $('avatarBtn').focus({preventScroll:true})
    if(apply)commit()
  }
  $('avatarBtn').onclick=()=>{
    draft=profiles.map(p=>({...p}));angle=.31;index=0;zoom=0
    $('modelZoom').textContent='Acercar'
    $('menu').inert=true;$('menu').classList.add('hide');modal.classList.remove('hide')
    refresh();$('modelSlot').querySelector('button').focus();click()
  }
  name.oninput=()=>{draft[index].name=clean(name.value)}
  $('kitReset').onclick=()=>{draft[index]=defaults(index);refresh()}
  $('kitCancel').onclick=()=>close(false)
  $('kitSave').onclick=()=>close(true)
  $('modelZoom').onclick=e=>{zoom=(zoom+1)%3;e.currentTarget.textContent=['Acercar','Ver rostro','Cuerpo entero'][zoom]}
  $('modelLeft').onclick=()=>angle-=Math.PI/4
  $('modelRight').onclick=()=>angle+=Math.PI/4
  slot.onpointerdown=e=>{slot.setPointerCapture(e.pointerId);down=e.clientX}
  slot.onpointermove=e=>{if(down!==null){angle+=(e.clientX-down)*.016;down=e.clientX}}
  slot.onlostpointercapture=()=>down=null
  modal.onkeydown=e=>{
    if(e.key==='Escape'){e.preventDefault();close(false);e.stopPropagation()}
    if(e.key==='Tab'){
      const focus=modal.querySelectorAll('button,input'),first=focus[0],last=focus[focus.length-1]
      if(e.shiftKey&&e.target===first){last.focus();e.preventDefault()}
      if(!e.shiftKey&&e.target===last){first.focus();e.preventDefault()}
    }
  }
  summary()
  return {
    get open(){return !!draft},
    hand(i,v){profiles[i].hand=v;save()},
    render(dt,time){
      const r=slot.getBoundingClientRect(),p=player,s=p.hs,t=reduced?0:time
      if(!r.width||!r.height)return
      const f=p.rig.sex==='f',size=f?1.7:1.88
      Object.assign(p.v,{x:0,z:0,face:0,clock:t,crouch:.14,lean:.06,yaw:.14*s,breath:.005*Math.sin(t*2.6),
        look:-.14*Math.sin(angle),blink:Math.max(0,Math.cos(t*1.85-2.2))**160,
        rx:s*.51,ry:1.24+.019*Math.sin(t*2),rz:.48,dx:s*.28,dy:.84,dz:.44})
      pose(p,dt);root.rotation.y=angle
      stage.environment=scene.environment
      cam.aspect=r.width/r.height
      const y=zoom===2?(f?1.464:1.6):size*(zoom?.754:.492),span=zoom===2?.496:zoom?.98:size*1.24
      cam.position.set(0,y+(zoom===2?.024:.12),Math.max(span, (zoom===2?.444:zoom?.83:1.65)/cam.aspect)*2.01)
      cam.lookAt(0,y,0);cam.updateProjectionMatrix()
      const prev=renderer.toneMappingExposure
      renderer.toneMappingExposure=.64
      renderer.setRenderTarget(null);renderer.setScissorTest(false)
      renderer.setViewport(0,0,innerWidth,innerHeight);renderer.clear()
      renderer.setViewport(r.left,innerHeight-r.bottom,r.width,r.height)
      renderer.render(stage,cam)
      renderer.setViewport(0,0,innerWidth,innerHeight);renderer.toneMappingExposure=prev
    }
  }
}
