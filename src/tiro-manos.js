// Un reloj por gesto, alimentado sólo por mediciones nuevas de cámara.
// El final de una repetición nunca cuenta también como inicio de otra ronda.
export function replayHands(){
 let start=null,last=-Infinity,release=null,locked=false,progress=0
 function cancel(){start=null;progress=0}
 return {
  get locked(){return locked},
  get progress(){return progress},
  clear(){cancel();locked=false;last=-Infinity;release=null},
  end(){if(start!=null)locked=true;cancel()},
  expire(t){if(t-last>210){cancel();release=null}},
  sample(points,t,review,aspect){
   if(!Number.isFinite(t)||t<=last)return false
   this.expire(t);last=t
   const seen=i=>{
    const p=points?.[i]
    return p&&Number.isFinite(p.x+p.y)&&(p.visibility??1)>.55&&(p.presence??1)>.5
   }
   if(![11,12,15,16].every(seen)){cancel();release=null;return false}
   const a=points[11],b=points[12]
   const width=Math.max(.06,Math.hypot((b.x-a.x)*aspect,b.y-a.y))
   const rise=Math.min(a.y-points[15].y,b.y-points[16].y)/width
   if(locked){
    if(rise<.04){release??=t;if(t-release>=110){locked=false;release=null}}
    else release=null
    return false
   }
   if(!review||rise<(start==null?.38:.26)){cancel();return false}
   start??=t
   progress=Math.min(1,(t-start)/550)
   if(progress<1)return false
   this.end()
   return true
  }
 }
}
