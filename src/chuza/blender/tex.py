import cairocffi as c, math, numpy as np, os
O='/home/claude/chuza/r/'
CREAM=(.93,.87,.74);CH=(.70,.045,.03);PE=(.012,.13,.135);INK=(.012,.02,.025);AM=(.95,.52,.08)
def surf(w,h):
    s=c.ImageSurface(c.FORMAT_RGB24,w,h); return s,c.Context(s)
def srgb(t): return tuple(max(0,x)**(1/2.2) for x in t)
def mural(name='mural',W=5600,H=1000,lanes=7,pal=(CREAM,CH,PE,AM)):
    """Op-art propio: anillos concéntricos por pista, partidos por la línea de tiro."""
    s,x=surf(W,H); p=W/lanes; cy=H*.52
    x.set_source_rgb(*srgb(PE)); x.paint()
    for i in range(lanes):
        cx=p*(i+.5); n=9
        for half in(0,1):
            x.save(); x.rectangle(cx-p/2,0 if half==0 else cy,p,cy if half==0 else H-cy); x.clip()
            for k in range(n):
                r=(n-k)/n*p*.72
                seq=[pal[0],pal[2],pal[1],pal[2]] if (half+i)%2==0 else [pal[1],pal[0],pal[2],pal[0]]
                x.set_source_rgb(*srgb(seq[k%4])); x.arc(cx+(p*.028*k*(1 if half else -1)),cy,r,0,7); x.fill()
            x.restore()
        x.set_source_rgb(*srgb(pal[3])); x.arc(cx,cy,p*.045,0,7); x.fill()
    s.write_to_png(O+name+'.png')
def flap(rows,name,title=None,cols=None,W=2048):
    """Tablero de paletas. rows: lista de listas (texto,peso,color)"""
    n=len(rows); H=int(W*.105*n+W*.05); s,x=surf(W,H); x.set_source_rgb(.03,.035,.04); x.paint()
    y=W*.025; rh=W*.105
    for row in rows:
        tot=sum(r[1] for r in row); X=W*.018; ww=W*.964/tot
        for t,wt,col in row:
            cw=ww*wt; a=W*.0028
            x.rectangle(X+a,y+a*2,cw-2*a,rh-4*a); x.set_source_rgb(.085,.09,.095); x.fill()
            g=c.LinearGradient(0,y,0,y+rh); g.add_color_stop_rgba(0,1,1,1,.10); g.add_color_stop_rgba(.49,1,1,1,.02); g.add_color_stop_rgba(.5,0,0,0,.35); g.add_color_stop_rgba(.6,0,0,0,0)
            x.rectangle(X+a,y+a*2,cw-2*a,rh-4*a); x.set_source(g); x.fill()
            x.select_font_face('Familjen Grotesk',c.FONT_SLANT_NORMAL,c.FONT_WEIGHT_BOLD); fs=rh*.74; x.set_font_size(fs)
            e=x.text_extents(t)
            if e[2]>cw*.9: fs*=cw*.9/e[2]; x.set_font_size(fs); e=x.text_extents(t)
            x.move_to(X+cw/2-e[2]/2-e[0],y+rh/2+fs*.35); x.set_source_rgb(*(col or (.95,.9,.8))); x.show_text(t)
            x.rectangle(X+a,y+rh/2-1.5,cw-2*a,3); x.set_source_rgb(.01,.01,.01); x.fill()
            X+=cw
        y+=rh
    s.write_to_png(O+name+'.png'); return W/H
def score(name,players,w0=3.2):
    R=(.95,.33,.2);rows=[]
    for nm,fr,tot,act in players:
        rows.append([(nm,w0,(1,.72,.25) if act else None)]+[(f,1,R if f=='X' else None) for f in fr]+[(tot,1.7,(1,.72,.25) if act else None)])
    return flap(rows,name)
def sign(name,txt,W=1600,H=260,bg=PE,fg=CREAM,font='Familjen Grotesk'):
    s,x=surf(W,H); x.set_source_rgb(*srgb(bg)); x.paint(); x.select_font_face(font,0,1); x.set_font_size(H*.66); e=x.text_extents(txt)
    x.move_to(W/2-e[2]/2-e[0],H*.5-e[1]/2-(e[3]+e[1])/2); x.set_source_rgb(*srgb(fg)); x.show_text(txt); s.write_to_png(O+name+'.png')
