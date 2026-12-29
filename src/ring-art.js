import {TextureLoader,SRGBColorSpace} from 'three'

let art
// Start decoding before the ring is built. Share each texture between the
// portrait, the gym and the bout, including the standalone file's data URLs.
export function ringArt(){
  if(art)return art
  const loader=new TextureLoader(),skins={}
  let pending=0
  const settled=()=>{pending--}
  function load(url){
    pending++
    const tex=loader.load(url,settled,undefined,settled)
    tex.colorSpace=SRGBColorSpace
    return tex
  }
  for(const [name,url] of Object.entries(RING_SKIN)){
    const tex=skins[name]=load(url)
    tex.anisotropy=4
  }
  const crowd=typeof PLATEA_MAP==='string'?load(PLATEA_MAP):null
  return art={skins,crowd,get ready(){return pending===0}}
}
