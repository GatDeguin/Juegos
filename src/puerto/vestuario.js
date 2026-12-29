// Appearance is local to Vega. New replays carry a short versioned choice
// for each row, old saves and corrupted values fall back independently.
const hair=[
 ['Corto','Short',2,0x302523],['Degradado','Fade',1,0x211a19],['Ondas','Waves',4,0x312320],
 ['Castaño','Chestnut',2,0x644535],['Cobre','Copper',4,0x89442a],['Rubio','Blond',1,0xb08855],
 ['Canas','Silver',2,0x948b87],['Rapado','Shaved',0,0x31211b]
]
const skin=[
 ['Trigueña','Olive',0xdeb598],['Marfil','Ivory',0xf5d2bc],['Miel','Honey',0xd79571],
 ['Bronce','Bronze',0xb27656],['Castaña','Chestnut',0x945945],['Ébano','Ebony',0x633b34]
]
const hide=[
 ['Azul de club','Club blue',0x235fbc,0xe7b16b,0],['Rojo de pelea','Fight red',0xb42126,0xffecc9,1],
 ['Negro y oro','Black & gold',0x241e1d,0xc89a48,2],['Marfil','Ivory',0xcfc4a7,0x273551,3],
 ['Cuero curtido','Saddle',0x874123,0xebbf77,4],['Petróleo','Petrol',0x116762,0xbfced0,5],
 ['Bordó','Oxblood',0x772033,0x1c151b,6],['Plata','Silver',0x747d87,0x263047,7],
 ['Esmeralda','Emerald',0x116437,0xece3c8,1],['Violeta','Violet',0x594587,0xcc994b,3]
]
const trunks=[
 ['Marino','Navy',0x0e3062],['Negro','Black',0x181820],['Cereza','Cherry',0x76182b],
 ['Oro viejo','Old gold',0xaa742b],['Crema','Cream',0xe2dac8],['Turquesa','Teal',0x0d6973],
 ['Violeta','Violet',0x423071],['Verde','Green',0x214f39]
]
// Jaw width, zygoma, chin, mouth and beard. The impact lattice is unchanged.
const faces=[
 ['Vega','Vega',0,-.022,.14],['Afeitado','Clean-shaven',2,-.057,0],
 ['Angular','Angular',9,-.094,.36],['Barba cerrada','Full stubble',7,.15,.94],
 ['Pómulos altos','High cheekbones',4,-.018,.08],['Mandíbula ancha','Square jaw',17,.157,.33]
]
const builds=[['Atlético','Athletic',1.04],['Ligero','Lean',.92],['Compacto','Stocky',1.12],['Robusto','Powerful',1.164]]
const ink=[['Sin tinta','None'],['Brújula','Compass'],['Laurel','Laurel'],['Sol del puerto','Harbor sun']]
const options=[
 ['Build','Físico','Build',builds],['Face','Rostro','Face',faces],['Skin','Piel','Skin',skin],
 ['Hair','Pelo','Hair',hair],['Glove','Guantes','Gloves',hide],['Trunk','Short','Trunks',trunks],['Ink','Tatuaje','Tattoo',ink]
]
const key='pulso.ropa.v1',defaults='0000000'
const safe=raw=>typeof raw==='string'&&raw.length===options.length?
 options.map(([,a,b,choices],i)=>choices[raw[i]]?raw[i]:'0').join(''):defaults
let saved=defaults,draft,previous
try{saved=safe(globalThis.localStorage?.getItem(key))}catch{}
export const locker={
 focus:'Build',
 begin(){draft=saved;this.focus='Build'},
 cycle(part,delta=1){
   const i=options.findIndex(o=>o[0]===part)
   if(i<0)return
   if(draft==null)this.begin()
   const n=options[i][3].length
   draft=draft.slice(0,i)+(+draft[i]+(delta<0?-1:1)+n)%n+draft.slice(i+1)
   this.focus=part
 },
 defaults(){draft=defaults},
 save(){
   saved=draft??saved;draft=null
   try{globalThis.localStorage?.setItem(key,saved);return true}catch{return false}
 },
 cancel(){draft=null},
 snapshot(){return saved},
 rows(en=false){
   const pick=draft??saved
   return options.map(([key,es,eng,items],i)=>{
     const index=+pick[i],r=items[index]
     const c=key==='Hair'?r[3]:['Skin','Glove','Trunk'].includes(key)?r[2]:null
     return {key,label:en?eng:es,value:r[+!!en],index,count:items.length,color:c==null?null:'#'+c.toString(16).padStart(6,'0')}
   })
 },
 read(raw){
   const value=raw??draft??saved
   if(previous?.value===value)return previous
   const code=safe(value)
   return previous={value:code,build:builds[code[0]][2],face:faces[code[1]],skin:skin[code[2]][2],
      hair:hair[code[3]],glove:+code[4],trunk:trunks[code[5]][2],ink:+code[6]}
 }
}
export {hide as gloveStyles}

// Ink is in the same rest space as the pores, under the moving sweat film.
// One signed distance field, three flash designs, no decal geometry or map.
export function paintInk(mat){
 const mark={value:0},compile=mat.onBeforeCompile,cache=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>cache+'-ink'
 mat.onBeforeCompile=function(shader,renderer){
   compile.call(this,shader,renderer)
   shader.uniforms.clubMark=mark
   shader.fragmentShader='uniform float clubMark;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   if(clubMark>.5){
     vec2 t=(vBody.xy-vec2(.106,.815))/.074;
     float feather=max(.013,length(fwidth(t))*.55);
     float r=length(t);
     if(vBody.z>.025&&r<1.12){
       float a=atan(t.y,t.x+.00001);
       float d=2.;
       vec3 tint=vec3(.109,.165,.193);
       if(clubMark<1.5){
         vec2 p=abs(t);
         float needle=min(p.x,p.y)+.19*max(p.x,p.y)-.185;
         float star=abs(p.x-p.y)*.707+.22*r-.142;
         float tick=max(abs(r-.716)-.05,abs(sin(a*16.))*.057-.02);
         d=min(min(abs(r-.655)-.017,abs(r-.806)-.022),tick);
         d=min(d,max(min(needle,star),.123-r));
         d=min(d,abs(r-.075)-.033);
         if(needle<0.&&p.x>p.y&&t.y*t.x<0.)tint*=2.3;
       }else if(clubMark<2.5){
         vec2 p=vec2(abs(t.x),t.y+.042);
         float u=atan(p.y,p.x+.0001);
         d=max(abs(length(p)-.655)-.023,u-.97);
         float cell=clamp(floor((u+1.38)*3.8),0.,8.)/3.8-1.286;
         vec2 axis=vec2(cos(cell),sin(cell));
         vec2 sprig=vec2(dot(p,axis)-.654,dot(p,vec2(-axis.y,axis.x)));
         float leaf=abs(abs(sprig.x)-.099-.68*sprig.y)+4.4*sprig.y*sprig.y-.065;
         d=min(d,leaf);
         d=min(d,max(abs(p.y+.605+p.x*.7)-.02,p.x-.288));
       }else{
         vec2 p=t-vec2(0.,-.114);
         float sun=length(p);
         float rays=abs(sin(9.*atan(p.y,p.x+.00001)))*.13+abs(sun-.701)*.22-.047;
         d=max(min(rays,min(sun-.378,abs(sun-.466)-.023)),-p.y);
         if(p.y>.04&&sun<.4)tint=vec3(.39,.085,.066);
         float wave=p.y+.126-.048*sin(8.*p.x);
         d=min(d,max(abs(mod(wave+.075,.15)-.075)-.025,max(abs(wave+.16)-.219,abs(p.x)-.843-.49*p.y)));
       }
       float dye=(1.-smoothstep(-feather,feather,d))*smoothstep(.025,.073,vBody.z);
       diffuseColor.rgb*=mix(vec3(1.),tint,dye*.91);
     }
   }`)
 }
 return mark
}
