// node armar.mjs [salida] — arma un único HTML autónomo
import {conBiblioteca} from '../../tools/biblioteca.mjs'
import fs from 'node:fs';import {gzipSync} from 'node:zlib';import esbuild from 'esbuild';
const out=process.argv[2]||'Chuza.html',b64=(f)=>fs.readFileSync(f).toString('base64');
const js=esbuild.buildSync({entryPoints:['src/juego.js'],bundle:true,minify:true,format:'iife',write:false,target:'es2022',legalComments:'none',loader:{'.json':'json'}}).outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
let R='';for(const n of fs.readdirSync('pack').sort()){if(/\.npz$|env2/.test(n))continue;const gz=/\.(bin|json)$/.test(n);R+=`<script type="text/plain" data-r="${n}"${gz?' data-gz="1"':''}>${gz?gzipSync(fs.readFileSync('pack/'+n),{level:9}).toString('base64'):b64('pack/'+n)}</script>\n`}
// MediaPipe junta métricas de uso y las manda a Google cada 60 s. Acá no sale nada: se vacía la cola y, además, la página prohíbe toda conexión externa.
const leerV=f=>{let b=fs.readFileSync(f);if(f.endsWith('vision.mjs')){const a='flush(t,e){if(this.error)',s=b.toString();if(s.split(a).length!==2||!s.includes('https://odml.pa.googleapis.com/v1/log'))throw Error('cambió el envío de métricas de MediaPipe: revisar');b=Buffer.from('/* modificado: sin envío de métricas */'+s.replace(a,'flush(t,e){this.j=[];return t?.();if(this.error)').replace('https://odml.pa.googleapis.com/v1/log','data:,'))}return b};
const V={js:'vision/vision.mjs',loader:'vision/loader.js',wasm:'vision/vision.wasm',pose:'vision/pose.task'};for(const k in V)R+=`<script type="text/plain" data-v="${k}">${gzipSync(leerV(V[k]),{level:9}).toString('base64')}</script>\n`;
const F={CC:'data:font/woff2;base64,'+b64('fonts/cc.woff2'),F5:'data:font/woff2;base64,'+b64('fonts/f5.woff2'),F7:'data:font/woff2;base64,'+b64('fonts/f7.woff2'),SA:'data:image/webp;base64,'+b64('mini/subsuelo.webp'),SB:'data:image/webp;base64,'+b64('mini/salina.webp'),SC:'data:image/webp;base64,'+b64('mini/estacion.webp'),RECURSOS:R,JUEGO:js};
const html=fs.readFileSync('src/page.html','utf8').replace(/__([A-Z0-9]+)__/g,(m,k)=>F[k]??m);
fs.writeFileSync(out,conBiblioteca(html,'chuza'));console.log(out,(fs.statSync(out).size/1048576).toFixed(1)+' MB','código',(js.length/1024|0)+' KB');
