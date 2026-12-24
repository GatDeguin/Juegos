// Carga de recursos embebidos (base64 + gzip) y reconstrucción de geometría cuantizada
import * as T from 'three';
const b64=id=>{const e=document.getElementById(id);if(!e)return null;const s=atob(e.textContent.trim());e.textContent='';const n=s.length,a=new Uint8Array(n);for(let i=0;i<n;i++)a[i]=s.charCodeAt(i);return a};
export async function gunzip(u8){return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())}
// En la web, los recursos de la cámara llevan data-url y se descargan recién al encenderla
export async function blobAsset(id,gz=true){const e=document.getElementById(id);if(e?.dataset.url){const r=await fetch(e.dataset.url);if(!r.ok)throw new Error('No se pudo descargar el seguimiento de la mano. Revisá la conexión.');return new Uint8Array(await r.arrayBuffer())}const a=b64(id);if(!a)return null;return gz?await gunzip(a):a}
const tick=()=>new Promise(r=>setTimeout(r,0));
export async function loadPack(onp){
 const J=JSON.parse(new TextDecoder().decode(await blobAsset('a-json')));onp(.08,'Encendiendo los faroles');await tick();
 const B=(await blobAsset('a-geo')).buffer;onp(.2,'Acomodando las banquetas');await tick();
 const names=Object.keys(J.tex),tex={};let done=0;
 const pack=b64('a-tex'),dv=new DataView(pack.buffer);let o=4+dv.getUint32(0,true);const idx=JSON.parse(new TextDecoder().decode(pack.subarray(4,o)));
 await Promise.all(names.map(async n=>{const[a,l]=idx[n];const im=await createImageBitmap(new Blob([pack.subarray(o+a,o+a+l)],{type:'image/webp'}),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'});
  const t=new T.Texture(im);t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.needsUpdate=true;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;tex[n]=t;done++;onp(.2+.5*done/names.length,'Lustrando la barra')}));
 return{J,B,tex}
}
export function geom(P,e){
 const{B}=P,g=new T.BufferGeometry(),n=e.nv;
 const u16=new Uint16Array(B,e.p,n*4),pos=new Float32Array(n*3),[lo,sp]=e.pb;for(let i=0;i<n;i++)for(let k=0;k<3;k++)pos[i*3+k]=lo[k]+u16[i*4+k]/65535*sp[k];
 g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(new Int8Array(B,e.n,n*4),4),3,0,true));
 const uu=new Uint16Array(B,e.u,n*2),uv=new Float32Array(n*2),[ul,us]=e.ub;for(let i=0;i<n;i++){uv[i*2]=ul[0]+uu[i*2]/65535*us[0];uv[i*2+1]=ul[1]+uu[i*2+1]/65535*us[1]}
 g.setAttribute('uv',new T.BufferAttribute(uv,2));
 if(e.l!==undefined)g.setAttribute('uv1',new T.BufferAttribute(new Uint16Array(B,e.l,n*2),2,true));
 if(e.c!==undefined)g.setAttribute('aL',new T.BufferAttribute(new Uint8Array(B,e.c,n*4),4,true));
 if(e.j!==undefined){g.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(B,e.j,n*4),4));g.setAttribute('skinWeight',new T.BufferAttribute(new Uint8Array(B,e.w,n*4),4,true))}
 if(e.m){g.morphTargetsRelative=true;g.morphAttributes.position=e.m.map(o=>{const s=new Int16Array(B,o,n*4),f=new Float32Array(n*3);for(let i=0;i<n;i++)for(let k=0;k<3;k++)f[i*3+k]=s[i*4+k]/32767*e.mr;return new T.BufferAttribute(f,3)})}
 g.setIndex(new T.BufferAttribute(n<65536?new Uint16Array(B,e.i,e.ni):new Uint32Array(B,e.i,e.ni),1));g.computeBoundingSphere();return g
}
