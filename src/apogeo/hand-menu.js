// An open hand can rest over a visible flight control. A pinch is reserved for
// aiming and grabbing. Loss, a held tool, or a screen change cancels the dwell.
export class HandMenu{
 constructor(){this.reset()}
 reset(){this.target=null;this.held=0;this.latch=null}
 step(button,dt,visible,open){
  if(!visible||!open||!button){
   this.target=null;this.held=0
   if(visible&&open&&!button)this.latch=null
   return false
  }
  if(this.latch)return false
  if(this.target!==button){this.target=button;this.held=0}
  this.held+=Math.min(dt,.08)
  if(this.held<1.15)return false
  this.held=0;this.latch=button
  return true
 }
}
export function flightMenu(marker){
 const state=new HandMenu()
 return (dt,hand,enabled,showCursor)=>{
  const open=enabled&&hand.visible&&!hand.closed&&!hand.block
  if(!open){
   marker.hidden=true
   state.step(null,dt,false,false)
   return false
  }
  const x=(hand.x+1)*.5*(innerWidth-1),y=(1-hand.y)*.5*(innerHeight-1)
  // Only navigation and view controls. Never consent, record, restart or leave by dwell.
  const button=document.elementFromPoint(x,y)?.closest('#suspend,#look,#stay,#domeLight,#tourLight,#scenes button,#options button:first-child[data-resume]')
  const activate=state.step(button,dt,true,true)
  marker.hidden=!button&&!showCursor
  if(!marker.hidden){
   marker.style.transform='translate3d('+x+'px,'+y+'px,0)'
   marker.style.setProperty('--dwell',Math.round(360*state.held/1.15)+'deg')
  }
  if(activate){button.click();return true}
  return false
 }
}
