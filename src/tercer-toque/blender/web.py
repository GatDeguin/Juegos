"""Captura de HTML a PNG con las fuentes locales."""
from playwright.sync_api import sync_playwright
import os
F='/home/claude/work/tt/npm/node_modules/@fontsource/'
def css():
    fs=[('Truculenta','truculenta',900),('Truculenta','truculenta',700),('Archivo Narrow','archivo-narrow',600),('Archivo Narrow','archivo-narrow',700),('Archivo Narrow','archivo-narrow',500),('Archivo','archivo',900),('Saira Extra Condensed','saira-extra-condensed',800),('Permanent Marker','permanent-marker',400),('Caveat Brush','caveat-brush',400),('Sansita','sansita',900),('Chivo Mono','chivo-mono',700)]
    return ''.join(f"@font-face{{font-family:'{n}';font-weight:{w};src:url('file://{F}{p}/files/{p}-latin-{w}-normal.woff2')}}" for n,p,w in fs)
def shots(items,w,h,transparent=False,scale=1,typ='png'):
    """items: [(html,out)]"""
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--allow-file-access-from-files']); pg=b.new_page(viewport={'width':w,'height':h},device_scale_factor=scale)
        for html,out in items:
            f='/home/claude/work/tt/cache/_p.html'; open(f,'w').write('<!doctype html><meta charset=utf8><style>'+css()+'*{box-sizing:border-box;margin:0}body{width:%dpx;height:%dpx;overflow:hidden;%s}</style>'%(w,h,'background:transparent' if transparent else '')+html)
            pg.goto('file://'+f); pg.evaluate('document.fonts.ready'); pg.wait_for_timeout(120)
            pg.screenshot(path=out,omit_background=transparent,**({'type':'jpeg','quality':92} if out.endswith('jpg') else {}))
        b.close()
