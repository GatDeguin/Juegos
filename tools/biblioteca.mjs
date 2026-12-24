import fs from 'node:fs'

// Cada juego indica cuándo su portada está activa. La partida queda libre de controles del menú.
const portadas={
  chuza:'#pant[data-id="menu"]',
  'ultima-ronda':'#menu.on',
  pique:'#portada:not([hidden])',
  'tercer-toque':'#p-portada.ve'
}

export function conBiblioteca(html,id,offline=false){
  if(!portadas[id]||!html.includes('</head>')||!html.includes('</body>'))throw Error('Portada inválida: '+id)
  const css=`<style>
  a.library{display:none;position:fixed;z-index:10;top:max(12px,env(safe-area-inset-top));right:max(14px,env(safe-area-inset-right));padding:10px 14px;border:1px solid #fff6;border-radius:24px;background:#100f19df;color:#fff;font:600 14px/1.35 system-ui,sans-serif;text-decoration:none;pointer-events:auto}
  body:has(${portadas[id]}) a.library{display:block}
  a.library:hover,a.library:focus-visible{background:#fff;color:#151321}
  </style>`
  const link=`<a class="library" href="${offline?'Jugar':'index'}.html#${id}">← Biblioteca</a>`
  return html.replace('</head>',css+'</head>').replace('</body>',link+'</body>')
}

// Chuza y Tercer Toque ya contienen todos sus recursos. Sólo cambia el destino de retorno.
export function copiarPortatil(file){
  const html=fs.readFileSync('docs/'+file,'utf8')
  const link='class="library" href="index.html#'
  if(!html.includes(link))throw Error('Falta el enlace a la biblioteca en '+file)
  fs.writeFileSync(file,html.replace(link,'class="library" href="Jugar.html#'))
}
