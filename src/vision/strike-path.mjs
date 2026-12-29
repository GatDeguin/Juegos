// The ring alone determines physical contact, energy, hand and target height.
// Label one tracked stroke from its recent path in shoulder-relative metres.
// +x points away from the midline for either arm; +y is up, +z forward.
const rest=[0,1.47,0]
export function classifyStrike(hand,from,to,i,dt,legacy,elbow,chest=rest){
  const side=i?1:-1
  const path=hand.strikePath??=[]
  if(dt<=0||dt>.22||hand.lock){path.length=0;return legacy}
  // Start with the previous sample even on a low-rate camera. Reaching
  // back towards guard ends an arc; a pause at the top does not.
  const x=side*(to[0]-chest[0]),y=to[1]-chest[1],z=to[2]-chest[2]
  if(z<.26&&from[2]-to[2]>.006)path.length=0
  if(!path.length)path.push({x:side*(from[0]-chest[0]),y:from[1]-chest[1],z:from[2]-chest[2],t:0})
  const t=path.at(-1).t+dt
  const flare=elbow?side*(elbow[0]-chest[0]):0
  path.push({x,y,z,t,flare})
  while(path.length>2&&t-path[0].t>.32)path.shift()
  let outside=x,bottom=y,top=y,back=z,wide=flare
  for(const p of path){
    outside=Math.max(outside,p.x);bottom=Math.min(bottom,p.y)
    top=Math.max(top,p.y);back=Math.min(back,p.z);wide=Math.max(wide,p.flare||0)
  }
  const inward=outside-x,rise=y-bottom,drop=top-y,drive=z-back
  // A wide starting guard converges towards centre even for a jab.
  // Only a sweep with an outward load or a flared elbow is a hook.
  const flared=wide>.33||flare>.25||outside-path[0].x>.065||outside>.35
  // An overhand crests above the guard and drops towards the head.
  // A straight to the body descends too, but ends below the shoulders.
  if(y>.01&&top>.255&&drop>.09&&drop>.22*drive&&(flared||inward>.1))return 4096
  const sweep=flared&&outside>.212&&inward>.125&&inward>.38*drive
  const lift=(bottom<-.05||rise>.24)&&rise>.108&&rise>.36*drive
  if(lift&&sweep&&y<.045&&rise>.32*inward&&inward>.42*rise)return 8192
  if(sweep&&inward>.82*rise)return 512
  if(lift&&rise>.79*inward)return 1024
  return !elbow||path.length<3||drive<.08?legacy:0
}
