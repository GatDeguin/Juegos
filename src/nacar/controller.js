// Poll only while a controller is connected. Let pointer or key input take
// ownership immediately, even if a resting stick has some drift.
export function controller(status,pause,resume){
  const aim={active:false,x:0,y:0,fast:false}
  let running=false,held=new Set(),inMenu=false,wasPlaying=false
  function poll(){
    let pad
    try{pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p&&p.connected!==false)}catch{}
    if(!pad){running=aim.active=aim.fast=false;held.clear();return}
    requestAnimationFrame(poll)
    const state=status()
    const down=n=>!!pad.buttons[n]?.pressed
    const edge=n=>{
      const before=held.has(n),now=down(n)
      if(now)held.add(n);else held.delete(n)
      return now&&!before
    }
    const enter=edge(0),exit=edge(1),start=edge(9)
    const back=edge(12),next=edge(13),left=edge(14),right=edge(15)
    if(state==='play'){
      aim.fast=down(0)||down(7)
      const x=pad.axes[0]||0,y=-(pad.axes[1]||0)
      if(Math.hypot(x,y)>.18)aim.active=true
      if(aim.active){
        const axis=v=>Math.sign(v)*Math.max(0,(Math.abs(v)-.105)/.895)
        aim.x=axis(x);aim.y=axis(y)
      }
      inMenu=false
      if(start||exit)pause()
      wasPlaying=true
      return
    }
    aim.active=aim.fast=false
    if(state==='loading')return
    if((start||exit)&&state==='pause'){resume();return}
    if(exit&&state!=='home'){document.getElementById('close').click();return}
    const parent=state==='home'?document.body:document.getElementById('overlay')
    const controls=[...parent.querySelectorAll('button,input,select,a')].filter(el=>
      !el.matches(':disabled')&&el.getClientRects().length)
    if(!controls.length)return
    let i=controls.indexOf(document.activeElement)
    if(i<0||!inMenu){
      const initial=state==='home'?document.getElementById('manual'):
        parent.querySelector('#actions button.primary')||controls[0]
      if(i<0||wasPlaying)i=Math.max(0,controls.indexOf(initial))
      inMenu=true;wasPlaying=false
    }
    const focus=controls[i]
    const dir=Number(right)-Number(left)
    if(dir&&focus.matches('select,input[type=range]')){
      if(focus.type==='range'){dir>0?focus.stepUp(5):focus.stepDown(5);focus.dispatchEvent(new Event('input'))}
      else focus.selectedIndex=Math.max(0,Math.min(focus.options.length-1,focus.selectedIndex+dir))
      focus.dispatchEvent(new Event('change'))
    }else if(back||next||dir){
      i=(i+(back||left?-1:1)+controls.length)%controls.length
    }else if(enter||start){focus.click();return}
    if(document.activeElement!==controls[i])controls[i].focus()
  }
  function begin(){
    if(running)return
    running=true
    requestAnimationFrame(poll)
  }
  window.addEventListener('gamepadconnected',begin)
  // A page opened from the arcade may inherit an already active pad.
  try{if(Array.from(navigator.getGamepads?.()||[]).some(Boolean))begin()}catch{}
  return aim
}
