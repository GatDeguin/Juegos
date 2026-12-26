import * as T from 'three'

// Dos mapas lineales por superficie. Usar la misma UV para el mortero,
// el brillo y el relieve evita que los bordes resbalen durante el descenso.
export function relief(material,source,kind){
  const size=kind==='road'?1024:512
  const map=(bytes,w)=>{
    const t=new T.DataTexture(bytes,w,w)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
    t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true
    return t
  }
  const normal=map(new Uint8Array([128,128,255,255]),1)
  const rough=map(new Uint8Array([200,200,200,255]),1)
  material.normalMap=normal;material.roughnessMap=rough
  const strength=kind==='road'?2.4:kind==='stone'?1.92:.97
  function build(){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=size
    const ctx=canvas.getContext('2d')
    ctx.translate(0,size);ctx.scale(1,-1)
    ctx.drawImage(source.image,0,0,size,size)
    const pixels=ctx.getImageData(0,0,size,size).data
    const n=size*size
    const h=new Float32Array(n),normals=new Uint8Array(n*4),finish=new Uint8Array(n*4)
    for(let i=0;i<n;i++)h[i]=(pixels[i*4]+2*pixels[i*4+1]+pixels[i*4+2])/1020
    for(let i=0;i<n;i++){
      const x=i%size
      const a=h[x===0?i+size-1:i-1],b=h[x===size-1?i-size+1:i+1]
      const c=h[(i+n-size)%n],d=h[(i+size)%n]
      const dx=(a-b)*strength,dy=(c-d)*strength
      const k=127.5/Math.sqrt(1+dx*dx+dy*dy)
      const j=i*4
      normals[j]=128+dx*k;normals[j+1]=128+dy*k;normals[j+2]=128+k;normals[j+3]=255
      const wear=Math.min(255,236-98*h[i]+185*Math.abs(a+b+c+d-4*h[i]))
      finish[j]=finish[j+1]=finish[j+2]=wear;finish[j+3]=255
    }
    // Los mapas pueden haber sido usados por la primera pasada de preparación.
    for(const [t,data] of [[normal,normals],[rough,finish]]){
      t.dispose();t.image={data,width:size,height:size};t.needsUpdate=true
    }
  }
  if(source.image)build()
  else{
    const update=source.onUpdate
    source.onUpdate=()=>{
      source.onUpdate=update
      queueMicrotask(build)
    }
  }
}
