import {tree} from './partition.js'

self.onmessage=({data:{triangles,roots}})=>{
 const result=tree(triangles,roots)
 self.postMessage(result,[result.bounds.buffer,result.faces.buffer])
}
