// Matemática mínima (mundo con Z hacia arriba, igual que las fuentes de Blender) y carga de recursos.
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, mix=(a,b,t)=>a+(b-a)*t, smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
export const V=(x=0,y=0,z=0)=>[x,y,z], add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k], dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
export const mad=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], len=a=>Math.hypot(a[0],a[1],a[2]), nrm=a=>{const l=len(a)||1e-9;return[a[0]/l,a[1]/l,a[2]/l]}
export const lerp=(a,b,t)=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)], dist=(a,b)=>len(sub(a,b)), dxy=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
// matrices 3x3 por filas
export const I3=()=>[1,0,0,0,1,0,0,0,1]
export const mm=(a,b)=>[a[0]*b[0]+a[1]*b[3]+a[2]*b[6],a[0]*b[1]+a[1]*b[4]+a[2]*b[7],a[0]*b[2]+a[1]*b[5]+a[2]*b[8],a[3]*b[0]+a[4]*b[3]+a[5]*b[6],a[3]*b[1]+a[4]*b[4]+a[5]*b[7],a[3]*b[2]+a[4]*b[5]+a[5]*b[8],a[6]*b[0]+a[7]*b[3]+a[8]*b[6],a[6]*b[1]+a[7]*b[4]+a[8]*b[7],a[6]*b[2]+a[7]*b[5]+a[8]*b[8]]
export const mv=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]]
export const tr=m=>[m[0],m[3],m[6],m[1],m[4],m[7],m[2],m[5],m[8]]
export function rot(ax,a){const [x,y,z]=nrm(ax),c=Math.cos(a),s=Math.sin(a),t=1-c;return[t*x*x+c,t*x*y-s*z,t*x*z+s*y,t*x*y+s*z,t*y*y+c,t*y*z-s*x,t*x*z-s*y,t*y*z+s*x,t*z*z+c]}
export function between(a,b){a=nrm(a);b=nrm(b);const c=cross(a,b),s=len(c),d=dot(a,b);if(s<1e-7)return d>0?I3():rot(cross(a,[1,.1,.1]),Math.PI);return rot(c,Math.atan2(s,d))}
export const cols=(a,b,c)=>[a[0],b[0],c[0],a[1],b[1],c[1],a[2],b[2],c[2]]
export function frame(f,n){f=nrm(f);n=nrm(mad(n,f,-dot(n,f)));return cols(f,n,cross(f,n))}
export function rotvec(R){const c=clamp((R[0]+R[4]+R[8]-1)/2,-1,1),a=Math.acos(c);if(a<1e-6)return[0,0,0];if(Math.PI-a<1e-3){const x=Math.sqrt(Math.max(0,(R[0]+1)/2)),y=Math.sqrt(Math.max(0,(R[4]+1)/2)),z=Math.sqrt(Math.max(0,(R[8]+1)/2));return mul(nrm([x,y*Math.sign(R[1]||1),z*Math.sign(R[2]||1)]),a)}const k=a/(2*Math.sin(a));return[k*(R[7]-R[5]),k*(R[2]-R[6]),k*(R[3]-R[1])]}
export const fromvec=v=>{const a=len(v);return a<1e-8?I3():rot(v,a)}
export const quat=R=>{const t=R[0]+R[4]+R[8];let x,y,z,w,s;if(t>0){s=.5/Math.sqrt(t+1);w=.25/s;x=(R[7]-R[5])*s;y=(R[2]-R[6])*s;z=(R[3]-R[1])*s}else if(R[0]>R[4]&&R[0]>R[8]){s=2*Math.sqrt(1+R[0]-R[4]-R[8]);w=(R[7]-R[5])/s;x=.25*s;y=(R[1]+R[3])/s;z=(R[2]+R[6])/s}else if(R[4]>R[8]){s=2*Math.sqrt(1+R[4]-R[0]-R[8]);w=(R[2]-R[6])/s;x=(R[1]+R[3])/s;y=.25*s;z=(R[5]+R[7])/s}else{s=2*Math.sqrt(1+R[8]-R[0]-R[4]);w=(R[3]-R[1])/s;x=(R[2]+R[6])/s;y=(R[5]+R[7])/s;z=.25*s}return[x,y,z,w]}
export function rng(seed){let s=seed>>>0;const f=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};f.g=()=>Math.sqrt(-2*Math.log(f()+1e-9))*Math.cos(6.2832*f());f.u=(a,b)=>a+(b-a)*f();return f}
// resorte crítico
export class Spring{constructor(x,f=6){this.x=Array.isArray(x)?x.slice():x;this.v=Array.isArray(x)?x.map(()=>0):0;this.f=f}
 to(t,dt,f=this.f){const w=6.2832*f,e=1/(1+w*dt+.48*(w*dt)**2+.235*(w*dt)**3);if(Array.isArray(this.x)){for(let i=0;i<this.x.length;i++){const c=this.x[i]-t[i],k=(this.v[i]+w*c)*dt;this.v[i]=(this.v[i]-w*k)*e;this.x[i]=t[i]+(c+k)*e}}else{const c=this.x-t,k=(this.v+w*c)*dt;this.v=(this.v-w*k)*e;this.x=t+(c+k)*e}return this.x}
 set(x){if(Array.isArray(x)){this.x=x.slice();this.v=x.map(()=>0)}else{this.x=x;this.v=0}}}
// ---------- paquete de recursos: un solo gzip con índice
const T={f:Float32Array,H:Uint16Array,h:Int16Array,B:Uint8Array,b:Int8Array,I:Uint32Array}
export const A={}
export async function abrir(texto,avance){
 const cruda=Uint8Array.from(atob(texto),c=>c.charCodeAt(0)),r=new Blob([cruda]).stream().pipeThrough(new DecompressionStream('gzip')).getReader(),P=[];let n=0
 for(;;){const {done,value}=await r.read();if(done)break;P.push(value);n+=value.length;avance?.(n)}
 const b=new Uint8Array(n);let o=0;for(const p of P){b.set(p,o);o+=p.length}
 const k=new DataView(b.buffer).getUint32(0,true),ix=JSON.parse(new TextDecoder().decode(b.subarray(4,4+k)));const base=Math.ceil((4+k)/16)*16
 for(const [nom,d] of Object.entries(ix)){const s=b.buffer.slice(base+d[0],base+d[0]+d[1]);A[nom]=nom.endsWith('.json')?JSON.parse(new TextDecoder().decode(s)):s}
}
export const vista=(pk,k)=>{const j=A[pk+'.json'].v[k];if(!j)return null;return new T[j[2]](A[pk+'.bin'],j[0],j[1])}
export async function imagen(nom){return createImageBitmap(new Blob([A[nom]],{type:nom.endsWith('png')?'image/png':'image/jpeg'}),{imageOrientation:'flipY',colorSpaceConversion:'none'})}
