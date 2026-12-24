import * as T from 'three'
export const BRUTO=globalThis.__POLV||{}
const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
export async function inflar(k){const d=b64(BRUTO[k]);if(!k.endsWith('.bin'))return d;return new Uint8Array(await new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
export async function imagen(k){const b=new Blob([b64(BRUTO[k])],{type:'image/webp'});return createImageBitmap(b,{colorSpaceConversion:'none',premultiplyAlpha:'none'})}
export async function textura(k,{srgb=false,rep=false,an=1,flip=false,mip=true}={}){const t=new T.Texture(await imagen(k));t.flipY=false;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=an;t.generateMipmaps=mip;t.minFilter=mip?T.LinearMipmapLinearFilter:T.LinearFilter;t.needsUpdate=true;return t}
export async function mallas(k){const d=await inflar(k),n=new DataView(d.buffer,d.byteOffset).getUint32(0,true),H=JSON.parse(new TextDecoder().decode(d.subarray(4,4+n))),B=d.buffer.slice(d.byteOffset+4+n),o={}
  for(const m in H){if(m==='_'){o._=H._;continue}const h=H[m],g=new T.BufferGeometry(),nv=h.nv,A=(C,off,c)=>new C(B,off,nv*c)
    const p=A(Uint16Array,h.p,4),P=new Float32Array(nv*3);for(let i=0;i<nv;i++)for(let j=0;j<3;j++)P[i*3+j]=p[i*4+j]/65535*h.sc+h.lo[j]
    g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(A(Int8Array,h.n,4),4,true));g.setAttribute('uv',new T.BufferAttribute(A(Uint16Array,h.u,2),2,true))
    g.setAttribute('aC',new T.BufferAttribute(A(Uint8Array,h.c,4),4,true));g.setAttribute('aM',new T.BufferAttribute(A(Uint8Array,h.m,4),4,true))
    if(h.j!==undefined){g.setAttribute('skinIndex',new T.BufferAttribute(A(Uint8Array,h.j,4),4));g.setAttribute('skinWeight',new T.BufferAttribute(A(Uint8Array,h.w,4),4,true))}
    g.setIndex(new T.BufferAttribute(h.i32?new Uint32Array(B,h.i,h.ni):new Uint16Array(B,h.i,h.ni),1));o[m]=g}
  return o}
