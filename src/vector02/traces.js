// Una unidad es un metro. La cámara termina en z=0 y nunca lo sobrepasa.
// Descartar el detalle subpíxel al construir el sector evita cambios de
// nivel durante el avance y permite compartir los lotes estáticos del kit.
export function traces({k,mission:m,sector:s,roof,quality:q}){
  const {box,pipe}=k
  const rubber=0x161e25,steel=0x79868a,rim=0x434f56,ivory=0xe6d9b5
  const sides=[-1,1],focal=[405,649,974][q]
  const visible=(z,size)=>size*focal>Math.abs(z)*1.42
  const side=(m+s)%2?1:-1

  // Las ranuras quedan más bajas que el marco. Las barras corren sobre
  // el eje largo para que se distingan incluso a ras de suelo.
  function grate(x,z){
    const n=visible(z,.021)?7:4
    box(x,.003,z,.31,.006,.86,rubber)
    for(const a of sides){
      box(x+a*.139,.008,z,.032,.012,.86,rim)
      box(x,.008,z+a*.405,.246,.012,.05,steel)
      if(visible(z,.025))for(const b of sides){
        const X=x+b*.099,Z=z+a*.405
        pipe([X,.013,Z],[X,.017,Z],.013,rubber)
        if(visible(z,.017))pipe([X,.016,Z],[X,.02,Z],.0085,0xb5bab4)
      }
    }
    for(let i=0;i<n;i++)box(x+.246*((i+.5)/n-.5),.009,z,.119/n,.005,.762,steel)
    box(x,.008,z-.096,.246,.005,.032,rim)
  }

  // Dos ruedas patinan al girar. Las pasadas no tienen la misma presión
  // y se interrumpen antes de convertirse en otra línea de señalización.
  function skid(a,x,z,angle){
    for(const b of sides){
      const X=a*(x+.096*b)
      box(X,.0016,z,.028,.003,.59+b*.14,0x282f37,[0,angle,0])
      if(visible(z,.014))box(X+.027*a,.001,z,.012,.002,.32,0x576066,[0,angle+.022,0])
      box(X+angle*.52,.0016,z+.52,.02,.003,.196,0x353b42,[0,angle*.7,0])
    }
  }

  function ticket(x,z,angle,ink,paper=false){
    const w=paper?.21:.153,d=paper?.297:.084
    const part=(u,v,y,width,depth,c)=>box(x+Math.cos(angle)*u+Math.sin(angle)*v,y,
      z-Math.sin(angle)*u+Math.cos(angle)*v,width,.002,depth,c,[0,angle,0])
    part(0,0,.001,w,d,ivory)
    part(-w*.327,0,.0028,w*.179,d*.98,ink)
    if(visible(z,.015)){
      part(w*.296,d*.093,.0033,w*.173,d*.51,rim)
      part(-w*.029,-d*.229,.0033,w*.286,d*.151,steel)
    }
  }

  // Valija rígida con bandas, etiqueta y manija extensible. Queda contra
  // la hilera de butacas o la carga, fuera de la salida de pasajeros.
  function luggage(a,x,z,skin){
    const X=a*x
    box(X,.317,z,.24,.538,.397,skin)
    box(X,.315,z,.256,.507,.369,skin)
    box(X,.317,z,.036,.547,.407,rubber)
    for(const b of sides){
      const Z=z+b*.147
      for(const j of sides)pipe([X+j*.078,.032,Z],[X+j*.112,.032,Z],.032,rubber)
      box(X,.316,Z,.265,.548,.034,rim)
      box(X+.088*a,.715,z+b*.091,.017,.295,.018,steel)
      if(visible(z,.018))box(X-.137*a,.445,Z,.014,.063,.046,0xa29270)
    }
    box(X+.088*a,.861,z,.041,.033,.242,rubber)
    box(X+.074*a,.763,z+.089,.024,.128,.061,ivory,[-.142,0,0])
    if(visible(z,.024))for(let i=-2;i<=2;i++){
      box(X-.131*a,.319,z+.047*i,.016,.412,.021,skin)
    }
    skid(a,x-.121,z+.62,-a*.114)
  }

  // Canal de goma con tapa reemplazable. Los dos latiguillos vuelven a
  // cajas de piso independientes para no atravesar los zócalos luminosos.
  function loom(a,z){
    const x=4.225*a
    box(x,.022,z,.285,.044,1.23,rubber)
    for(const b of sides){
      box(x+b*.18,.026,z,.088,.023,1.22,rim,[0,0,-b*.35])
      box(x,.049,z+.307*b,.149,.019,.594,m===9?steel:0xcb8a33)
      const X=x+a*b*.047
      for(const end of sides){
        const Z=z+end*.907
        pipe([X,.022,z+end*.609],[X,.022,Z],.019,b===1?0xb7532a:0x293943)
        if(b===1){
          box(x,.033,Z,.244,.066,.183,rubber)
          box(x,.066,Z,.206,.017,.154,steel)
        }
      }
    }
    if(visible(z,.019))for(let j=-4;j<=4;j++)if(j){
      box(x,.06,z+.124*j,.117,.008,.019,rim,[0,.32,0])
    }
  }

  if(m===0||m===2||m===4&&s===0){
    const a=m===0?1:side
    luggage(a,m===0?4.52:m===2?4.304:4.46,m===0?-7.16:m===2?-4.944:-5.46,
      [0x984532,0x357477,0x977249][s])
    ticket(-4.105,-4.766-.19*s,.38+s*.46,0xb1512d)
    ticket(3.869,-5.175-.087*s,-.65-s*.2,0x22676e)
    if(m===2)skid(-a,4.22,-6.66,.117)
    else grate(-4.168,-6.74-.32*s)
    if(m===0)skid(-1,4.146,-8.84,.125)
  }else if(m===5&&s!==1){
    ticket(4.193,-5.36,-.48,0x387186,true)
    ticket(3.956,-4.956,.34,0x97472b,true)
    skid(-1,4.182,-6.53,.167)
  }else{
    const a=m===8&&s?(s===1?1:-1):side
    if(m===3||m>=7||roof)loom(a,m===7?-5.08:-5.901-.11*s)
    else grate(a*4.174,-5.804-.26*s)
    skid(-a,4.136,-5.906-.34*s,-a*.23)
    if(m<7)grate(-a*4.171,-9.41-.53*s)
    else if(m===8)ticket(-a*4.18,-5.003,.38,0x285067,true)
    else grate(-a*4.221,-8.27-.94*s)
  }
}
