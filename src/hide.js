import * as T from 'three'

// A repeatable 90 mm tile. R encodes the valleys between pebbles, G the
// variation in polish. Do not derive the normals from the printed ink.
let master
export function hide(repeat=1){
  if(!master){
    const n=256,bytes=new Uint8Array(n*n*4)
    let seed=158
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
    const sites=Array.from({length:1024},()=>[random(),random()])
    for(let y=0,o=0;y<n;y++)for(let x=0;x<n;x++,o+=4){
      const u=x/8+.27*Math.sin(y*Math.PI/16),v=y/8+.25*Math.sin(x*Math.PI/32)
      let a=10,b=10
      for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++)for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++){
        const p=sites[(i&31)+32*(j&31)],d=(u-i-p[0])**2+(v-j-p[1])**2
        if(d<a){b=a;a=d}else if(d<b)b=d
      }
      const ridge=1-Math.exp(-5*(Math.sqrt(b)-Math.sqrt(a)))
      const grain=40*random()
      bytes[o]=50+153*ridge+grain;bytes[o+1]=212-60*ridge+grain
      bytes[o+2]=bytes[o+3]=255
    }
    master=new T.DataTexture(bytes,n,n)
    master.wrapS=master.wrapT=T.RepeatWrapping
    master.magFilter=T.LinearFilter;master.anisotropy=4
    master.generateMipmaps=true;master.minFilter=T.LinearMipmapLinearFilter
    master.needsUpdate=true
  }
  if(repeat===1)return master
  const tex=master.clone()
  tex.repeat.set(repeat,repeat);tex.needsUpdate=true
  return tex
}
