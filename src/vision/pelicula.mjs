// Ten integration points in the pupil and in the broad tail of the lens.
export function spiral(tail){
  return Array.from({length:10},(_,i)=>{
    const u=(i+.5)/10,a=2.39996323*i,r=tail?Math.sqrt(-2*Math.log(1-u)):Math.sqrt(u)
    return [r*Math.cos(a),r*Math.sin(a)]
  })
}
// Calibrated with test-pulso-optica.mjs --optimize. Zero-centroid sampling
// keeps a point source from drifting as focus moves.
export const disk=[[.20227,-.10241],[-.21409,.10319],[.17482,-.73149],[.35413,.62741],[-.72093,-.24023],
  [.67899,-.38285],[-.16696,.73141],[-.34781,-.62937],[.7183,.23517],[-.67874,.38917]]
export const halo=[[-.1455,-.28225],[-.31213,.56784],[.26856,-1.08257],[.5853,.20345],[-1.23885,-.24459],
  [1.48604,-1.0799],[.29195,1.6686],[-1.08377,-1.65699],[1.65621,.71439],[-1.50782,1.19201]]
export const grade=[.68008,.77205,.6288,.27]
