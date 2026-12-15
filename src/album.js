// Only the game's panorama and WebGL drawing buffer are used. No camera video,
// DOM, preview, player identifiers or face data ever enter a photograph.
const key=i=>'juegos.vu.foto.'+i
const valid=row=>row&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(row.data)
function photo(i){
  try{
    const row=JSON.parse(localStorage.getItem(key(i)))
    return valid(row)?row:null
  }catch{return null}
}
export function clearAlbum(){
  for(let i=0;i<10;i++)try{localStorage.removeItem(key(i))}catch{}
}
export function expose(w,request){
  const scene=w.biome
  if(scene<0||scene>9)return
  const prev=photo(scene)
  if(prev&&prev.rank>=request.rank)return
  const canvas=document.createElement('canvas')
  canvas.width=640;canvas.height=400
  const ctx=canvas.getContext('2d')
  const src=w.gl.domElement,ratio=src.width/src.height
  const h=Math.min(w.h*.68,w.w/1.6,Math.max(request.p.r*6.3,w.h*.31)),width=1.6*h
  const x=Math.min(w.w-width,Math.max(0,request.p.x-width/2))/w.w
  const y=Math.min(w.h-h,Math.max(0,request.p.y-h/2))/w.h
  const bg=w.photo,k=bg.width/bg.height
  const dx=Math.min(1,ratio/k)*bg.width,dy=Math.min(1,k/ratio)*bg.height
  ctx.drawImage(bg,(bg.width-dx)/2+x*dx,(bg.height-dy)/2+y*dy,dx*width/w.w,dy*h/w.h,0,0,640,400)
  ctx.drawImage(src,x*src.width,y*src.height,src.width*width/w.w,src.height*h/w.h,0,0,640,400)
  try{
    const data=canvas.toDataURL('image/jpeg',.84)
    localStorage.setItem(key(scene),JSON.stringify({data,level:request.level,rank:request.rank}))
    return true
  }catch{return false}
}
export function viewAlbum(panel,tr,place){
  panel.innerHTML='<header><h2>'+tr('Cuaderno de campo','Field journal')+'</h2><button data-job="close" aria-label="'+tr('Volver','Back')+'">×</button></header>'+
    '<p>'+tr('Guardamos tu mejor foto de cada paisaje en este navegador. Seguí el vuelo hasta que el círculo se vuelva dorado para ganar 65 puntos. Tocá una foto para descargarla.',
      'Your best photo in each habitat stays in this browser. Follow a bird until the circle turns gold to earn 65 points. Select a photo to download it.')+'</p><div class="prints"></div>'
  const grid=panel.querySelector('.prints')
  for(let i=0;i<10;i++){
    const record=photo(i)
    const card=document.createElement(record?'a':'div')
    if(record){
      card.href=record.data;card.download='Vuelo-'+(i+1)+'.jpg'
      const img=new Image()
      img.src=record.data;img.alt=place(i)
      card.append(img)
    }
    const name=document.createElement('span')
    name.textContent=(record?'↓ ':'◇ ')+place(i)
    card.append(name);grid.append(card)
  }
  if(!panel.open)panel.showModal()
  panel.querySelector('button').focus()
}
