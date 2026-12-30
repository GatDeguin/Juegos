// A single time line for live flight, the replay and the trailer renderer.
// Record only crossings. No sound is generated when seeking backwards.
export function crossing(prev,f,chain,signals){
 if(!prev||prev.pass!==f.pass||f.reset||prev.reset||f.hit)return ''
 const from=prev.chain||0
 if(f.id==='lake'&&f.splash&&prev.splash?.t!==f.splash.t)return 'water'
 if(f.id==='pass'&&prev.s<2851&&f.s>=2851)return 'rift'
 if(prev.s<1649&&f.s>=1649)return 'rift'
 if(prev.s<1680&&f.s>=1680)return 'arch'
 if(chain>=130&&from<130)return 'century'
 if(chain>=80&&from<80)return 'eighty'
 if(f.tuck<=.13&&prev.tuck>.13)return 'open'
 if(signals&&f.t-signals.last<.21)return ''
 if(from<=0&&chain>0){if(signals)signals.last=f.t;return 'in'}
 if(from>0&&!chain&&from>=1){if(signals)signals.last=f.t;return 'out'}
 return ''
}
export const signText={in:'↓ Menos de 2 m',out:'↑ Fin de racha',eighty:'◆ 80 m seguidos',century:'◆ 130 m seguidos',water:'✦ Toque de guante',open:'Alas abiertas'}
