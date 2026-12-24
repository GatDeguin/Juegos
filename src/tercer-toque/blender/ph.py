import requests,sys,os,json
T='/home/claude/work/tt/tex/'
def tex(n,res='2k',maps=('Diffuse','nor_gl','Rough')):
    fs=requests.get('https://api.polyhaven.com/files/'+n,timeout=30).json(); o=[]
    for m in maps:
        k=next((x for x in fs if x.lower()==m.lower()),None)
        if not k: print(n,'sin',m,list(fs)[:12]); continue
        u=fs[k][res]['jpg']['url']; f=T+f'{n}_{m}.jpg'
        if not os.path.exists(f): open(f,'wb').write(requests.get(u,timeout=90).content)
        o.append(f)
    return o
def hdr(n,res='2k'):
    f=T+n+'.hdr'
    if not os.path.exists(f): open(f,'wb').write(requests.get(f'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/{res}/{n}_{res}.hdr',timeout=120).content)
    return f
if __name__=='__main__':
    a=requests.get('https://api.polyhaven.com/assets?t=textures',timeout=30).json(); 
    for q in ('brick','wood_floor','plank','concrete','sand','fabric','plaster','corrug','rust','roof','jersey','asphalt'): print(q,[k for k in a if q in k][:26])
    h=requests.get('https://api.polyhaven.com/assets?t=hdris',timeout=30).json(); print([k for k,v in h.items() if any(c in v['categories'] for c in('sunrise-sunset',)) and 'puresky' in k or 'beach' in k or 'night' in k or 'dusk' in k][:80])
    m=requests.get('https://api.polyhaven.com/assets?t=models',timeout=30).json(); print(len(m),[k for k in m if any(s in k for s in('bench','chair','lamp','lifeb','rope','barrel','crate','palm','grass','plant','boat','fire_ext','clock','ladder','radio','tv','cone','bucket','box','locker','cabinet','towel','bottle','fan','air','tree','shrub'))])
