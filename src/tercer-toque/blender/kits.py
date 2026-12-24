from web import shots
import os
T='/home/claude/work/tt/tex/'
K={'casa':dict(b='#efe6d2',s='#8c1a2b',n='#8c1a2b',club='EL GALPÓN',t='#8c1a2b'),
   'darsena':dict(b='#0d5560',s='#0a3a44',n='#f3c64b',club='DÁRSENA',t='#f3c64b'),
   'andina':dict(b='#1d2a6b',s='#101742',n='#ffffff',club='ANDINA',t='#e9edff'),
   'playa':dict(b='#f06a4d',s='#d9502f',n='#fff3dc',club='RESTINGA',t='#fff3dc'),
   'playa2':dict(b='#1f8f8a',s='#157a75',n='#fff3dc',club='MAREJADA',t='#fff3dc')}
def kit(team,num,name=''):
    f=f'{T}kit_{team}_{num}.png'
    if os.path.exists(f): return f
    if team=='civil':
        shots([('<div style="width:2048px;height:870px;background:#c9a24a"></div>',f)],2048,870); return f
    k=K[team]
    marks=''.join(f'<path d="M{x} 300 l-34 230" stroke="{k["t"]}" stroke-width="20" stroke-linecap="round" opacity=".95"/>' for x in (0,))
    def half(x,back):
        # 1024 px = 1 m ; v 0..0.85 m
        c=x+512
        s=f'<rect x="{x}" width="1024" height="870" fill="{k["b"]}"/>'
        s+=f'<rect x="{x}" width="270" height="870" fill="{k["s"]}"/><rect x="{x+754}" width="270" height="870" fill="{k["s"]}"/>'
        s+=''.join(f'<path d="M{x+(262+i*0) if d<0 else x+762} 0 v870" stroke="{k["t"]}" stroke-width="7"/>' for i in (0,) for d in (-1,1))
        # tres trazos: la firma del equipo
        if not back:
            s+=''.join(f'<path d="M{c-150+i*26} {300} l-18 78" stroke="{k["t"]}" stroke-width="13" stroke-linecap="round"/>' for i in range(3))
            s+=f'<text x="{c}" y="470" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="66" letter-spacing="3" fill="{k["n"]}">{k["club"]}</text>'
            s+=f'<text x="{c}" y="600" text-anchor="middle" font-family="Saira Extra Condensed" font-weight="800" font-size="150" fill="{k["n"]}">{num}</text>'
        else:
            s+=f'<text x="{c}" y="272" text-anchor="middle" font-family="Truculenta" font-weight="900" font-size="58" letter-spacing="5" fill="{k["n"]}">{name}</text>'
            s+=f'<text x="{c}" y="560" text-anchor="middle" font-family="Saira Extra Condensed" font-weight="800" font-size="330" fill="{k["n"]}">{num}</text>'
        return s
    shots([(f'<svg width="2048" height="870" style="display:block">{half(0,0)}{half(1024,1)}</svg>',f)],2048,870)
    return f
