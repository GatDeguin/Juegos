import {rankRun,winner} from './precision.mjs'
import {clock} from './flight.mjs'

export const pilots=[
 {name:'Cóndor',suit:0xf59b08,color:'#ffca32'},
 {name:'Puma',suit:0x00cec6,color:'#38ead6'},
 {name:'Zorro',suit:0xff4936,color:'#ff7764'}
]
export function eventPair(first){
 const results=[]
 const seats=[first,(first+1)%pilots.length]
 let at=0
 return {
  get index(){return seats[at]},
  get first(){return !at},
  get other(){return seats[1-at]},
  advance(){at=1-at;if(!at)results.length=0},
  submit(f,distance){results[at]=rankRun(f,distance)},
  title(){
   if(!at)return 'Turno 1 · '+pilots[first].name
   const champ=winner(...results)
   return champ===-1?'Empate':'Ganó '+pilots[seats[champ]].name
  },
  board(){
   return results.map(({score,time},i)=>{
    const p=pilots[seats[i]]
    return '<span style="color:'+p.color+'">'+p.name+'</span><b>'+score+' pts</b><span>'+clock(time)+'</span>'
   }).join('')
  }
 }
}
export function personalStorage(storage,index){
 if(index===null||!storage)return storage
 const prefix='rasante-local-'+index+'-'
 return {getItem:k=>storage.getItem(prefix+k),setItem:(k,v)=>storage.setItem(prefix+k,v),removeItem:k=>storage.removeItem(prefix+k)}
}
