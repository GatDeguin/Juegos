// Copia portable de Tercer Toque: el HTML de docs/ ya es autónomo.
// Para recompilarlo desde las fuentes: cd src/tercer-toque && npm install && npm run build
import fs from 'node:fs'
import {copiarPortatil} from './biblioteca.mjs'
import {pathToFileURL} from 'node:url'
export function buildTercerToque({pack}={}){
  if(pack)copiarPortatil('Tercer-Toque.html')
  console.log('Tercer-Toque.html',Math.round(fs.statSync('docs/Tercer-Toque.html').size/1024),'KiB')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)buildTercerToque({pack:process.argv.includes('--web')?null:{}})
