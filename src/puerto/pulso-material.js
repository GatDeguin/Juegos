// Short dry responses. The recordings in pulso-fx remain the attack of a
// punch. These mono transients are excited by pressure and surface motion.
// Modes: frequency (Hz), decay (s), relative gain, downward bend on loading.
const profiles={
  // The seam catches the target before the padding carries the load.
  // Each entry is the centre, width (s) and strength of a friction pulse.
  // Keep a short midrange response audible on a small loudspeaker.
  seam:{length:.113,grain:1.42,decay:.009,tone:5490,attack:.00048,relax:.005,
    creases:[[.0037,.0028,.88],[.0074,.0012,.51],[.017,.0052,.39],[.028,.0014,.22],[.041,.004,.11]],
    modes:[[294,.014,.46,241],[523,.011,.36,320],[1038,.005,.29,410]]},
  cushion:{length:.19,grain:1.3,decay:.018,tone:2120,attack:.0016,relax:.009,
    creases:[[.009,.004,.64],[.021,.006,.75],[.026,.0016,.34],[.042,.008,.25],[.069,.006,.14]],
    modes:[[142,.032,.54,98],[256,.021,.45,164],[457,.019,.27,184],[681,.009,.22,239]]},
  load:{length:.44,grain:.52,decay:.047,tone:362,attack:.0038,relax:.011,
    modes:[[63,.069,.76,57],[108,.051,.34,33],[204,.025,.14,23],[351,.013,.078,48]]},
  skid:{length:.172,grain:1.28,decay:.036,tone:4470,attack:.0037,relax:.031,
    creases:[[.013,.006,.51],[.028,.002,.74],[.037,.004,.86],[.055,.008,.57],
      [.065,.003,.44],[.091,.009,.33],[.107,.004,.26],[.124,.006,.13]],
    modes:[[522,.025,.166,-266],[922,.024,.104,-355],[1435,.015,.086,-520]]},
  // The padding, forearm, chest and near-ear thud release at different
  // rates. A sliding contact excites the hide along a much longer path.
  pad:{length:.131,grain:1.05,decay:.018,tone:2470,modes:[
    [196,.021,.49,108],[348,.013,.32,79],[617,.009,.13,179]]},
  arm:{length:.163,grain:1,decay:.02,tone:1420,modes:[
    [144,.025,.46,61],[294,.018,.28,109],[504,.011,.12,90]]},
  chest:{length:.27,grain:.98,decay:.028,tone:781,modes:[
    [74,.041,.44,58],[139,.027,.37,66],[211,.016,.12,124]]},
  bone:{length:.211,grain:1.25,decay:.026,tone:1150,modes:[
    [94,.032,.54,78],[195,.019,.36,127],[329,.014,.2,138]]},
  brush:{length:.169,grain:1,decay:.051,tone:3200,drag:true},
  // Leather dragged against fabric gives way over a broad area, without
  // the sharp attack or low frame response of a punch.
  wrap:{length:.236,grain:1.07,decay:.059,tone:1140,drag:true,attack:.016,modes:[
    [148,.032,.19,37],[241,.027,.15,82],[416,.019,.09,59]]},
  fill:{length:.31,grain:1.26,decay:.036,tone:859,modes:[
    [68,.05,.51,66],[131,.028,.37,103],[231,.018,.16,76]]},
  foam:{length:.142,grain:1.27,decay:.017,tone:1960,modes:[
    [164,.019,.49,128],[277,.014,.22,190],[455,.012,.16,157]]},
  tap:{length:.134,grain:1.13,decay:.018,tone:2530,modes:[
    [263,.013,.42,87],[557,.012,.24,136],[981,.007,.16,270]]},
  board:{length:.161,grain:1.36,decay:.014,tone:3810,modes:[
    [191,.019,.38,38],[367,.016,.21,17],[658,.012,.25,21],[1017,.008,.13,17]]},
  rope:{length:.205,grain:1,decay:.08,tone:3480,swish:true},
  // A taut leather palm releases more brightly than a soft air cell.
  palm:{length:.136,grain:1.55,decay:.013,tone:5150,modes:[
    [281,.012,.234,75],[514,.011,.201,183],[996,.005,.227,244]]},
  // A larger air cell than the speed bag. The elastic rebounds on its
  // own clock, with a falling pitch as the stretched cord unloads.
  bladder:{length:.185,grain:1.14,decay:.017,tone:2100,modes:[
    [156,.029,.49,98],[296,.021,.36,112],[571,.012,.14,180]]},
  elastic:{length:.25,grain:1.07,decay:.044,tone:1310,attack:.016,relax:.05,modes:[
    [147,.058,.22,46],[320,.043,.136,64],[811,.032,.072,101]]},
  // Rubber catches and releases after the initial sole loading. The
  // short upward rasp belongs to the sliding foot, not to the landing.
  sole:{length:.175,grain:1.09,decay:.039,tone:1590,drag:true,attack:.011,relax:.024,modes:[
    [804,.024,.112,-267],[1430,.035,.109,249],[1786,.011,.043,-288]]},
  click:{length:.043,grain:1.1,decay:.0036,tone:5710,modes:[
    [1022,.0057,.46,152],[2286,.0042,.28,225],[3640,.0045,.15,228]]},
  // A sprung shutter closes in a short metallic tick. Cupped hands
  // excite a much broader band and lose their pitch almost immediately.
  shutter:{length:.068,grain:1.34,decay:.0048,tone:3840,modes:[
    [557,.008,.23,108],[1754,.006,.27,149],[2702,.0042,.16,45]]},
  clap:{length:.127,grain:1.72,decay:.011,tone:4110,modes:[
    [714,.011,.19,225],[1321,.006,.17,146],[2148,.006,.13,335]]},
  // A distributed load flexes the frame under the canvas for longer
  // than a skipping step. The weave releases before the platform does.
  canvas:{length:.525,grain:1.02,decay:.047,tone:930,attack:.0036,modes:[
    [58,.082,.47,46],[88,.057,.26,74],[139,.042,.17,84],[305,.017,.14,135]]},
  land:{length:.185,grain:1.47,decay:.026,tone:1720,modes:[
    [84,.031,.59,48],[171,.019,.27,62],[412,.012,.14,40]]},
}

// A fixed seed keeps extra audio work from advancing the match's generator.
// Generate once per material in memory, at 24 kHz, resampled by Web Audio.
export function response(ctx,name){
  const shape=profiles[name],rate=24000
  const buffer=ctx.createBuffer(1,Math.ceil(rate*shape.length),rate)
  const d=buffer.getChannelData(0)
  let seed=shape.tone*1009+247
  let mid=0,low=0,peak=.0001
  const turn=2*Math.PI,attack=shape.attack?rate*shape.attack:18
  const filter=1-Math.exp(-turn*shape.tone/rate)
  const bass=1-Math.exp(-turn*shape.tone*.17/rate)
  const modes=shape.modes?.map(([f,life,amp,fall])=>({
    phase:0, step:turn*f/rate,down:turn*fall/rate,level:amp,damping:Math.exp(-1/(rate*life))
  }))
  // Precompute decay multipliers. There are no allocations or nested
  // iterator destructurings per frame on the first strike of a material.
  const relax=Math.exp(-1/(rate*(shape.relax??.011))),decay=Math.exp(-1/(rate*shape.decay))
  // Generate only the short region that each crease occupies. This
  // scratch space is neither saved nor recreated on subsequent contacts.
  const folds=shape.creases&&new Float32Array(d.length)
  if(folds)for(const [at,width,amount] of shape.creases){
    const mid=Math.round(rate*at),half=Math.ceil(rate*width)
    for(let j=-half;j<=half;j++)folds[mid+j]+=amount*(1-(j/half)**2)**2
  }
  let compression=1,grain=1
  for(let i=0;i<d.length;i++){
    const t=i/rate
    seed=Math.imul(seed,1664525)+1013904223>>>0
    const excite=seed/2147483648-1
    mid+=filter*(excite-mid)
    low+=bass*(mid-low)
    let strength=grain+(folds?folds[i]:0)
    grain*=decay
    if(shape.drag){
      // Patchy traction: pressure builds, breaks and resumes on the seam.
      strength*=Math.min(1,t/.006)*(.79+.15*Math.cos(217*t)+.06*Math.sin(490*t))
      strength+=.38*Math.exp(-((t-.058)**2)/.00037)
    }
    if(shape.swish){
      // Air builds up along the cable before its brief pass on the mat.
      const phase=(t-.07)/.046
      strength=.62*Math.exp(-phase*phase)
      if(t>.09)strength+=.77*Math.exp(-((t-.097)**2)/.00004)
    }
    let x=shape.grain*strength*(mid-low)
    if(modes)for(let j=0;j<modes.length;j++){
      const m=modes[j]
      x+=m.level*Math.sin(m.phase)
      m.level*=m.damping
      m.phase+=m.step+m.down*compression
    }
    compression*=relax
    d[i]=x*Math.min(1,i/attack,(d.length-i-1)/130)
    peak=Math.max(peak,Math.abs(d[i]))
  }
  for(let i=0;i<d.length;i++)d[i]*=.9/peak
  return buffer
}
