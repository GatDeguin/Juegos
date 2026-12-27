// Sólo la biblioteca ya compilada. En Codespaces la sesión de GitHub protege el puerto privado.
import {createServer} from 'node:http'
import {createReadStream, realpathSync} from 'node:fs'
import {realpath, stat} from 'node:fs/promises'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {join, extname, sep} from 'node:path'
import {createGzip} from 'node:zlib'
import {pipeline} from 'node:stream'
import {spawn} from 'node:child_process'

const root=realpathSync(fileURLToPath(new URL('../docs/',import.meta.url)))+sep
const types={
  html:'text/html; charset=utf-8', js:'text/javascript; charset=utf-8', wasm:'application/wasm',
  jpg:'image/jpeg', ico:'image/x-icon', webp:'image/webp', png:'image/png', woff2:'font/woff2',
  txt:'text/plain; charset=utf-8', webm:'audio/webm', mp3:'audio/mpeg', wav:'audio/wav'
}
const port=8080
export function biblioteca(){
  return createServer(async(req,res)=>{
    function end(code){res.writeHead(code);res.end()}
    if(req.method!=='GET'&&req.method!=='HEAD')return end(405)
    const host=req.headers.host?.split(':')[0].toLowerCase()
    const domain=process.env.GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN||'app.github.dev'
    const codespace=process.env.CODESPACE_NAME
    if(host!=='localhost'&&host!=='127.0.0.1'&&!(codespace&&host===codespace+'-'+port+'.'+domain))return end(403)
    try{
      let path=decodeURIComponent(req.url.split('?')[0])
      if(path==='/')path='/index.html'
      if(!/^\/(?:[\w-]+\/)*[\w-][\w.-]*$/.test(path))return end(404)
      const file=await realpath(join(root,path))
      if(!file.startsWith(root))return end(404)
      const {size,mtimeMs}=await stat(file)
      const ext=extname(file).slice(1)
      if(!ext)return end(404)
      const tag='W/"'+size+'-'+Math.trunc(mtimeMs)+'"'
      res.setHeader('X-Content-Type-Options','nosniff')
      res.setHeader('Referrer-Policy','no-referrer')
      res.setHeader('Cache-Control','private, no-cache')
      res.setHeader('Vary','Accept-Encoding')
      res.setHeader('ETag',tag)
      if(req.headers['if-none-match']===tag)return end(304)
      res.setHeader('Content-Type',types[ext]||'application/octet-stream')
      res.setHeader('Accept-Ranges','bytes')
      const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range)
      let start=0,endAt=size-1
      if(range&&(range[1]||range[2])){
        start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]))
        if(range[1]&&range[2])endAt=Math.min(endAt,Number(range[2]))
        if(start>endAt){res.setHeader('Content-Range','bytes */'+size);return end(416)}
        res.statusCode=206
        res.setHeader('Content-Range','bytes '+start+'-'+endAt+'/'+size)
      }
      const compress=!range&&size>4096&&/^(html|js|wasm|txt)$/.test(ext)&&
        /(?:^|,)\s*gzip\s*(?:,|$)/i.test(req.headers['accept-encoding']||'')
      if(compress)res.setHeader('Content-Encoding','gzip')
      else res.setHeader('Content-Length',endAt-start+1)
      if(req.method==='HEAD'||size===0)return res.end()
      const source=createReadStream(file,{start,end:endAt})
      pipeline(source,...(compress?[createGzip({level:3})]:[]),res,err=>{if(err)res.destroy()})
    }catch{end(404)}
  })
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(process.argv.includes('--background')){
    const child=spawn(process.execPath,[process.argv[1]],{detached:true,stdio:'ignore',windowsHide:true})
    child.unref()
  }else{
    biblioteca().listen(port,'127.0.0.1',()=>console.log('Fichines en http://127.0.0.1:'+port))
  }
}
