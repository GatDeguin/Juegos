// Mano en primera persona: esqueleto anatómico, agarre resuelto por IK, y gesto de lanzamiento
import * as T from 'three';import{patch}from'./render.js';import GR from'./grip.json';
const V=T.Vector3,Q=T.Quaternion,M4=T.Matrix4;
const qa=new Q,qb=new Q,va=new V,vb=new V,vc=new V,m=new M4;
const ease=(a,b,t)=>{t=Math.min(1,Math.max(0,(t-a)/(b-a)));return t*t*(3-2*t)};
export class Hand{
 constructor(P,W,scene,left=false){const J=P.J.hand;this.N=J.names;this.I=Object.fromEntries(J.names.map((n,i)=>[n,i]));this.H=J.H.map(h=>new V(...h));this.T=J.T.map(h=>new V(...h));this.par=J.par;this.g=new T.Group;scene.add(this.g);
  this.contact={centre:{value:new T.Vector4()},axis:{value:new V()}}
  const d=P.J.mats.mano,mt=patch(new T.MeshStandardMaterial({map:W.col(d.d),normalMap:W.lin(d.n),roughness:.54,envMapIntensity:.75,color:new T.Color(.66,.65,.66)}),{direct:true,skin:true,grasp:this.contact});mt.normalScale.setScalar(1.12);
  this.B=this.N.map(n=>{const b=new T.Bone;b.name=n;this.g.add(b);return b});this.sk=new T.Skeleton(this.B,this.H.map(h=>new M4().makeTranslation(-h.x,-h.y,-h.z)));{const g=W.G.mano;if(!g.userData.cut){const w=this.H[this.I['wrist.R']],e=this.H[this.I['lowerarm01.R']],a=e.clone().sub(w),L2=a.lengthSq(),p=g.attributes.position,ix=g.index.array,o=[];const far=i=>va.fromBufferAttribute(p,i).sub(w).dot(a)/L2>.62;for(let i=0;i<ix.length;i+=3)if(!(far(ix[i])&&far(ix[i+1])&&far(ix[i+2])))o.push(ix[i],ix[i+1],ix[i+2]);g.setIndex(o);g.userData.cut=1}}this.mesh=new T.SkinnedMesh(W.G.mano,mt);this.mesh.bind(this.sk,new M4);this.mesh.frustumCulled=false;this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.g.add(this.mesh);
  // manga de camisa arremangada: cubre el codo y sigue al antebrazo
  const sg=new T.CylinderGeometry(1,1,1,40,46,true),sp=sg.attributes.position,N3=(a,y)=>Math.sin(a*3+y*31)*.5+Math.sin(a*5-y*47+1.7)*.3+Math.sin(a*2+y*83)*.2;for(let i=0;i<sp.count;i++){const a=Math.atan2(sp.getZ(i),sp.getX(i)),h=.5-sp.getY(i);let r=.057+.016*Math.min(1,h*2.2);const y=h*.62;const roll=y<.012?.004*Math.sin(y/.012*Math.PI)+.0045:y<.040?.0085-.0010*Math.sin((y-.012)/.028*Math.PI):y<.046?.0055:.001;r+=roll+(y>.046?.0042:.0011)*N3(a,y);if(y<.001)r-=.006;sp.setXYZ(i,Math.cos(a)*r,y,Math.sin(a)*r*.94)}sg.computeVertexNormals();
  const sm_=patch(new T.MeshStandardMaterial({map:W.col('worn_plaster_wall_d'),color:new T.Color(.075,.11,.17),roughness:.92,envMapIntensity:.6,side:T.DoubleSide}),{direct:true});if(P.tex.amigo_clon){sm_.normalMap=W.lin('amigo_clon');sm_.normalScale.setScalar(.5)}this.sl=new T.Mesh(sg,sm_);this.sl.castShadow=true;this.sl.receiveShadow=true;this.sl.frustumCulled=false;this.g.add(this.sl);
  this.pose={};for(const k of['grip','open','rest']){this.pose[k]=this.N.map(n=>GR[k][n]?new Q(...GR[k][n]):new Q)}
  this.f=new V(...GR.f);this.pn=new V(...GR.p);this.G=new V(...GR.G);this.ax=new V(...GR.ax);this.wr=this.H[this.I['wrist.R']];this.el=this.H[this.I['lowerarm01.R']];
  // marco de reposo: eje del dardo + dirección de nudillos
  const z=this.ax.clone().negate(),y=this.f.clone().addScaledVector(z,-this.f.dot(z)).normalize(),x=new V().crossVectors(y,z);this.F=new M4().makeBasis(x,y,z).invert();
  this.R=this.N.map(()=>new Q);this.X=this.N.map(()=>new V);this.q=this.N.map(()=>new Q);this.k={grip:1,open:0};this.left=left;this.dartM=new M4;this.wq=new Q}
 setLeft(l){this.left=l}
 /** gc: centro de agarre (mundo), D: dirección del dardo, U: arriba de los nudillos, elbow: codo (mundo); grip/open: mezcla 0..1 */
 solve(gc,D,U,elbow,grip,open,trem=0){
  // Guardar el eje del barril antes de reflejar la pose para los zurdos.
  this.contact.centre.value.set(gc.x,gc.y,gc.z,ease(.4,.96,grip)*(1-ease(0,.59,open)))
  this.contact.axis.value.copy(D).normalize()
  const mir=this.left?-1:1;const inv=v=>this.left?v.x*=-1:0; // zurdos: se resuelve en espejo y se refleja el grupo
  gc=va.copy(gc);const d=vb.copy(D).normalize(),u=vc.copy(U),e=new V().copy(elbow);const cx=this.cx||0;if(this.left){gc.x=2*cx-gc.x;d.x*=-1;u.x*=-1;e.x=2*cx-e.x}
  const z=d.clone().negate(),y=u.addScaledVector(z,-u.dot(z)).normalize(),x=new V().crossVectors(y,z);m.makeBasis(x,y,z).multiply(this.F);const qh=this.wq.setFromRotationMatrix(m);
  const w=this.G.clone().applyQuaternion(qh).negate().add(gc); // muñeca
  // antebrazo: giro mínimo desde la orientación de la mano, largo constante
  const rd=this.wr.clone().sub(this.el),L=rd.length(),fd=w.clone().sub(e).normalize();const cur=rd.clone().normalize().applyQuaternion(qh);qa.setFromUnitVectors(cur,fd);const qf=qa.clone().multiply(qh);const eb=w.clone().addScaledVector(fd,-L);
  const I=this.I;for(let i=0;i<this.N.length;i++){const n=this.N[i],p=this.par[i],R=this.R[i],X=this.X[i];
   if(n.startsWith('upperarm')){R.copy(qf);X.copy(this.H[i]).sub(this.el).applyQuaternion(qf).add(eb)}
   else if(n==='lowerarm01.R'){R.copy(qf);X.copy(eb)}
   else if(n==='lowerarm02.R'){R.copy(qf);X.copy(this.H[i]).sub(this.el).applyQuaternion(qf).add(eb)}
   else if(n==='wrist.R'){R.copy(qh);X.copy(w)}
   else{X.copy(this.H[i]).sub(this.H[p]).applyQuaternion(this.R[p]).add(this.X[p]);const q=this.q[i];q.copy(this.pose.rest[i]).slerp(this.pose.grip[i],grip).slerp(this.pose.open[i],open);if(trem&&n.startsWith('finger')){qb.setFromEuler(new T.Euler(Math.sin(trem*3+i)*.012,0,Math.cos(trem*2.3+i*2)*.010));q.multiply(qb)}R.copy(this.R[p]).multiply(q)}
   this.B[i].position.copy(X);this.B[i].quaternion.copy(R)}
  this.sl.position.copy(eb).addScaledVector(fd,L*.36);this.sl.quaternion.setFromUnitVectors(new V(0,1,0),fd.clone().negate());
  this.g.scale.x=mir;this.g.position.x=this.left?2*cx:0;this.mesh.material.side=this.left?T.BackSide:T.FrontSide;return this}
}
export{ease}
