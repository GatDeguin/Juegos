import * as T from 'three';
const TI={'<f4':Float32Array,'<u2':Uint16Array,'<i2':Int16Array,'<u4':Uint32Array,'|u1':Uint8Array,'|i1':Int8Array,'<i4':Int32Array};
const cache=new Map;
export async function bytes(n){if(cache.has(n))return cache.get(n);const e=document.querySelector(`script[data-r="${n}"]`);let b;
  if(e){const r=await fetch('data:application/octet-stream;base64,'+e.textContent.trim());b=await r.arrayBuffer();if(e.dataset.gz)b=await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();e.remove()}
  else b=await(await fetch('pack/'+n)).arrayBuffer();cache.set(n,b);return b}
export const json=async n=>JSON.parse(new TextDecoder().decode(await bytes(n)));
export const ver=(buf,[o,n,t])=>new TI[t](buf,o,n);
export async function imagen(n){return createImageBitmap(new Blob([await bytes(n)],{type:'image/webp'}),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})}
export async function textura(n,{mip=true,rep=false,an=8}={}){const t=new T.Texture(await imagen(n));t.flipY=false;t.generateMipmaps=mip;t.minFilter=mip?T.LinearMipmapLinearFilter:T.LinearFilter;t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=rep?T.RepeatWrapping:T.ClampToEdgeWrapping;t.anisotropy=an;t.needsUpdate=true;return t}
// panorama codificado en raíz: se decodifica a media precisión para que los reflejos borrosos conserven energía
export async function panorama(n,R){const im=await imagen(n),c=new OffscreenCanvas(im.width,im.height),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);const d=x.getImageData(0,0,im.width,im.height).data,o=new Uint16Array(d.length),L=new Uint16Array(256);for(let i=0;i<256;i++)L[i]=T.DataUtils.toHalfFloat((i/255)**3*R);const uno=T.DataUtils.toHalfFloat(1);for(let i=0;i<d.length;i+=4){o[i]=L[d[i]];o[i+1]=L[d[i+1]];o[i+2]=L[d[i+2]];o[i+3]=uno}
  const t=new T.DataTexture(o,im.width,im.height,T.RGBAFormat,T.HalfFloatType);t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.wrapS=T.RepeatWrapping;t.needsUpdate=true;return t}
export function geoQ(buf,m){const g=new T.BufferGeometry,p=ver(buf,m.pos),f=new Float32Array(m.n*3);for(let i=0;i<m.n;i++)for(let k=0;k<3;k++)f[i*3+k]=m.lo[k]+p[i*4+k]/65535*m.s;g.setAttribute('position',new T.BufferAttribute(f,3));g.setIndex(new T.BufferAttribute(ver(buf,m.idx),1));return g}
