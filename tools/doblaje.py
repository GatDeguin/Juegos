"""Render the bundled Spanish voice takes using the offline Supertonic 3 model."""
from pathlib import Path
import sys, json, hashlib
cache=Path('../Laser/.cache/dub')
sys.path.insert(0,str(cache/'lib'))
import numpy as np
from scipy import signal
import soundfile as sf
from supertonic import TTS
actors={'Inés':('F2',1.014,.958),'Vega':('M5',.987,.98),'Mara':('F4',1,1),'Riel':('M4',1.012,1.075),'Ícaro':('M2',.982,.872),'Alma':('F5',.981,1.02),'Tomi':('M1',.957,1.118)}
out=Path('src/voces')
out.mkdir(exist_ok=True)
tts=TTS(model_dir=cache/'model',auto_download=False,intra_op_num_threads=5,inter_op_num_threads=1)
voices={k:tts.get_voice_style(voice_name=v) for k,(v,*_) in actors.items()}
manifest={}
script=Path('src/guion.txt').read_text('utf8').splitlines()
script.extend(line.split('|',1)[1] for line in Path('src/radio.txt').read_text('utf8').splitlines() if '|' in line)
for line in script:
    if '|' not in line:continue
    who,text,_=line.split('|')
    if who not in actors:continue
    _,speed,rate=actors[who]
    digest=hashlib.sha1(line.encode()).hexdigest()[:12]
    f=out/(digest+'.ogg')
    if not f.exists():
        np.random.seed(int(digest[:8],16))
        wave,_=tts.synthesize(text,voices[who],lang='es',speed=speed*(1.023 if '!' in text else 1),total_steps=15,silence_duration=.206)
        x=signal.resample_poly(wave.ravel(),24000,round(tts.sample_rate*rate))
        x=signal.sosfilt(signal.butter(2,85,'highpass',fs=24000,output='sos'),x)
        active=np.flatnonzero(np.abs(x)>.006)
        x=x[max(0,active[0]-1600):active[-1]+2800]
        if who in ('Riel','Ícaro'):
            x[495:]+=.093*x[:-495]
            x*=1+(.16 if who=='Ícaro' else .064)*np.sin(np.arange(len(x))*.009)
        level=np.sqrt(np.mean(x[np.abs(x)>.006]**2))
        x=np.tanh(x*.156/max(level,.01))*.93
        x[:300]*=np.linspace(0,1,300)
        x[-300:]*=np.linspace(1,0,300)
        sf.write(f,x,24000,format='OGG',subtype='VORBIS',compression_level=.38)
    manifest[digest]=round(sf.info(f).duration,3)
    print(len(manifest),who,manifest[digest],flush=True)
(out/'duraciones.json').write_text(json.dumps(manifest,indent=2))
