import datos from './grada-datos.js'
// Piel y oclusión de la versión de grada. Origen a la altura de los ojos,
// +Z hacia delante, en metros. No requiere texturas, huesos ni expresiones.
function abrir(s,C){
 const u=Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 return new C(u.buffer)
}
export function perfilGrada(T,k=0){
 const [p,c,i]=datos[k%datos.length],g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(Float32Array.from(abrir(p,Int16Array),v=>v*.00001),3))
 g.setAttribute('color',new T.BufferAttribute(Float32Array.from(abrir(c,Uint8Array),v=>v/170),3))
 g.setIndex(new T.BufferAttribute(abrir(i,Uint16Array),1))
 g.computeVertexNormals()
 return g
}
