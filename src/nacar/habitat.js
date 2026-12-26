import {garden} from './reef.js'
import {patterns} from './patterns.js'

// Transfer the typed arrays, not copies of the Three.js scene graph.
self.onmessage=({data:id})=>{
  if(id===-1){
    const {wave,detail,stone}=patterns()
    const maps=[wave,detail,stone].map(t=>t.image.data)
    self.postMessage({id,maps},maps.map(a=>a.buffer))
  }else{
    const geo=garden(id)
    const data=[geo.index,...['position','normal','color','region'].map(key=>geo.attributes[key])].map(a=>a.array)
    data.push(geo.userData.low)
    self.postMessage({id,data},data.map(a=>a.buffer))
  }
}
