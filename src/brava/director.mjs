import {smooth} from './surf.mjs'

// Score each eight-second window, giving clean landings room for the splash.
// Only recorded events drive the edit, so seeking and export use the same shots.
export function highlights(frames){
 let first=0,best=-Infinity
 for(let end=480;end<frames.length;end++){
   const start=end-480,a=frames[start],b=frames[end]
   const tail=frames[end-24],head=frames[start+25]
   const landing=tail.landed-head.landed
   const value=b.score-a.score+1800*landing+700*(tail.grabs-head.grabs)
     +Math.min(2,tail.graze-head.graze)*350-1800*(a.air+b.air)
   if(value>best){first=start;best=value}
 }
 return {first,final:Math.min(first+480,frames.length-1)}
}

export function shots(frames,first,final){
 const cuts=[]
 for(let i=first;i<=final;i++){
   if(!frames[i].inside)continue
   const start=i
   let touch=-1,peak=0
   while(i<=final&&frames[i].inside){
     const s=frames[i]
     if(s.streak>peak){peak=s.streak;touch=i-s.streak+1}
     i++
   }
   // Cut just before contact and come out of POV as the tube opens.
   const from=Math.max(first+38,start+19,peak>10?touch-9:start+57)
   const until=Math.min(final-25,i+16)
   if(until-from>=58)cuts.push([from,until])
 }
 return cuts
}

export function shotAt(s,cuts){
 const pov=cuts.some(([from,until])=>s.tick>=from&&s.tick<until)
 const arc=smooth(.02,1.17,s.air)
 const speed=Math.min(1,Math.abs(s.heading)*.61)
 return {pov,arc,speed}
}
