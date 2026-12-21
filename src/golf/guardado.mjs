// Opciones del avatar y preferencias guardadas en el navegador.
import {cleanNames,MAX_PLAYERS} from './partida.mjs'

export const OPTIONS={
 torso:{label:'Cuerpo',values:[['recto','Recto'],['curvo','Curvo']]},
 pelo:{label:'Pelo',values:[['corto','Corto'],['largo','Largo'],['cola','Cola'],['rulos','Rulos'],['pelado','Rapado']]},
 barba:{label:'Barba',values:[['no','Sin barba'],['sombra','Sombra'],['candado','Candado'],['llena','Completa']]},
 gorra:{label:'Cabeza',values:[['gorra','Gorra'],['visera','Visera'],['piluso','Piluso'],['boina','Boina'],['no','Nada']]},
 lentes:{label:'Lentes',values:[['no','Sin lentes'],['sol','De sol'],['vista','De ver']]},
 cuello:{label:'Cuello',values:[['polo','Polo'],['redondo','Redondo']]},
 manga:{label:'Mangas',values:[['corta','Cortas'],['larga','Largas']]},
 estampa:{label:'Estampa',values:[['liso','Lisa'],['rayas','Rayas'],['finas','Rayas finas'],['rombos','Rombos'],['bicolor','Bicolor']]},
 pantalon:{label:'Abajo',values:[['largo','Pantalón'],['bermuda','Bermuda'],['pollera','Pollera']]},
 guante:{label:'Guante',values:[['si','Con guante'],['no','Sin guante']]},
 toalla:{label:'Toalla',values:[['no','Sin toalla'],['si','En el cinturón']]}
}
export const COLORS={
 piel:['#f0c9a8','#e0ad8a','#c98f6a','#a9714b','#7d4f32','#553322'],
 colorPelo:['#17100c','#2b1b12','#5a3620','#8d5b2e','#c99a55','#8f8d8a','#a33b22'],
 ojos:['#5b3b22','#2f1d12','#4f6f52','#4c7196'],
 color1:['#f2f1ec','#2c6aa8','#1f3350','#b33a3f','#2f7d64','#d8a12f','#7a5aa8','#24282e'],
 color2:['#f4f2ea','#1f3350','#b33a3f','#2f7d64','#e2b23c','#24282e'],
 colorPantalon:['#3a3f4a','#c9b693','#e9e6dd','#22304c','#23262b','#6d3b3a'],
 colorGorra:['#f5f3ee','#1f3350','#b33a3f','#2f7d64','#23262e','#d8a12f'],
 colorZapato:['#f1efe9','#23262b','#7a4a2a']
}
export const COLOR_LABEL={piel:'Piel',colorPelo:'Pelo',ojos:'Ojos',color1:'Remera',color2:'Detalles',colorPantalon:'Abajo',colorGorra:'Cabeza',colorZapato:'Zapatos'}
export const DEFAULT_LOOK={torso:'recto',pelo:'corto',barba:'no',gorra:'gorra',lentes:'no',cuello:'polo',manga:'corta',estampa:'liso',pantalon:'largo',guante:'si',toalla:'no',
 contextura:1,cara:0,piel:'#c98f6a',colorPelo:'#2b1b12',ojos:'#5b3b22',color1:'#2c6aa8',color2:'#f4f2ea',colorPantalon:'#3a3f4a',colorGorra:'#f5f3ee',colorZapato:'#f1efe9'}
export const PRESETS=[DEFAULT_LOOK,
 {...DEFAULT_LOOK,torso:'curvo',pelo:'cola',gorra:'visera',color1:'#f2f1ec',color2:'#b33a3f',estampa:'bicolor',pantalon:'pollera',colorPantalon:'#22304c',piel:'#e0ad8a',colorPelo:'#8d5b2e',cara:3,toalla:'si'},
 {...DEFAULT_LOOK,contextura:1.8,gorra:'boina',barba:'llena',manga:'larga',color1:'#b33a3f',colorGorra:'#23262e',colorPantalon:'#c9b693',piel:'#a9714b',colorPelo:'#17100c',colorZapato:'#7a4a2a',cara:5},
 {...DEFAULT_LOOK,contextura:.5,pelo:'rulos',gorra:'no',lentes:'sol',cuello:'redondo',estampa:'rombos',pantalon:'bermuda',color1:'#2f7d64',color2:'#e2b23c',colorPantalon:'#e9e6dd',piel:'#7d4f32',cara:2}]

export function cleanLook(raw,base=DEFAULT_LOOK){
 const look={...base};if(!raw||typeof raw!=='object')return look
 for(const [k,o] of Object.entries(OPTIONS))if(o.values.some(v=>v[0]===raw[k]))look[k]=raw[k]
 for(const k of Object.keys(COLORS))if(typeof raw[k]==='string'&&/^#[0-9a-f]{6}$/i.test(raw[k]))look[k]=raw[k]
 for(const [k,a,b] of [['contextura',0,2.2],['cara',0,9]]){const v=Number(raw[k]);if(raw[k]!==null&&raw[k]!==''&&Number.isFinite(v))look[k]=Math.min(b,Math.max(a,v))}
 return look
}
const KEY='golfSerrano4'
export function loadSaved(storage){
 let raw={};try{raw=JSON.parse(storage.getItem(KEY))||{}}catch{}
 const list=Array.isArray(raw.players)&&raw.players.length?raw.players.slice(0,MAX_PLAYERS):[{}]
 const names=cleanNames(list.map(p=>p?.name))
 return {players:list.map((p,i)=>({name:names[i],look:cleanLook(p?.look,PRESETS[i])})),mode:raw.mode==='hoyos'?'hoyos':'golpes',course:typeof raw.course==='string'?raw.course:'sierra',quality:['high','med','low'].includes(raw.quality)?raw.quality:null,
  fog:['off','original'].includes(raw.fog)?raw.fog:'auto'}
}
export function saveAll(data,storage){try{storage.setItem(KEY,JSON.stringify(data))}catch{/* El juego funciona igual sin guardar. */}}
