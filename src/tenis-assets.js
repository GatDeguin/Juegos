// GitHub Pages loads the stadium by demand. The single-file edition uses the
// very same names as keys and decodes only the requested sky and textures.
const embedded = document.querySelector('#tenis-assets')
const localUrls = new Map()
let files
function bytes(data) {
  return Uint8Array.fromBase64 ? Uint8Array.fromBase64(data) : Uint8Array.from(atob(data), c => c.charCodeAt(0))
}
function unpack() {
  if (!files) {
    files = JSON.parse(embedded.textContent)
    embedded.remove()
  }
}
function asset(name) {
  if (!embedded) return new URL(name, document.baseURI).href
  if (!localUrls.has(name)) {
    unpack()
    if (!files[name]) throw Error('Falta el recurso '+name)
    const type = name.endsWith('.jpg') ? 'image/jpeg' : 'application/octet-stream'
    localUrls.set(name, URL.createObjectURL(new Blob([bytes(files[name])], {type})))
    delete files[name]
  }
  return localUrls.get(name)
}

async function poseFiles() {
  if (!embedded) return window.vision.FilesetResolver.forVisionTasks(asset('vision/wasm'))
  unpack()
  const paths = {}
  for (const [key,extension,type] of [['wasmLoaderPath','js','text/javascript'],['wasmBinaryPath','wasm','application/wasm'],['model','task','application/octet-stream']]) {
    const name = extension==='task' ? 'models/pose.task' : 'vision/wasm/vision_wasm_internal.'+extension
    if (!localUrls.has(name)) {
      const stream = new Blob([bytes(files[name])]).stream().pipeThrough(new DecompressionStream('gzip'))
      const data = await new Response(stream).arrayBuffer()
      localUrls.set(name,URL.createObjectURL(new Blob([data],{type})))
      delete files[name]
    }
    if (key!=='model') paths[key]=localUrls.get(name)
  }
  return paths
}
