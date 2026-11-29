# Funk-Porträts als Comic-Bilder erzeugen (Bildgenerator auf Hugging Face, anonym – das Tageskontingent reicht nur
# für wenige Bilder). Das Skript macht dort weiter, wo es aufgehört hat: fertige Namen stehen in
# tools/radio-faces-done.txt; fehlende Porträts bleiben solange die gezeichneten aus make-radio-faces.cjs.
# Aufruf in webgl-3d/:  python3 tools/gen-radio-faces.py   (endet mit Code 1, sobald das Kontingent erschöpft ist)
import json, subprocess, sys, os, time
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); DONE=os.path.join(HERE,'radio-faces-done.txt'); ICONS=os.path.join(HERE,'..','public','icons')
done=set(open(DONE).read().split()) if os.path.exists(DONE) else set()
H='https://evalstate-flux1-schnell.hf.space/gradio_api'
STYLE="comic book portrait, graphic novel illustration, bold black ink outlines, flat cel shading, warm friendly expression, head and shoulders, facing viewer, centered, snowy alpine mountains and blue sky in background, clean, no text, no letters"
ROLE={'boss':"ski resort operations manager wearing a radio headset with microphone and a dark {c} winter jacket",
 'rescue':"mountain rescue medic wearing a red ski helmet and a red jacket with a white cross emblem",
 'piste':"snow groomer driver wearing a knitted {c} beanie with ski goggles pushed up on the forehead and a {c} ski jacket",
 'tech':"lift mechanic wearing a dark baseball cap and a yellow work jacket, holding a wrench"}
# level: jacket colour, region flavour, then per role: person description
T={
 'mittelgebirge':('green','Black Forest Germany',{'boss':'middle-aged man with grey full beard','rescue':'young blonde woman with a braid','piste':'man in his fifties with brown moustache','tech':'young man with messy dark hair and stubble'}),
 'vorland':('blue','Bavarian',{'boss':'woman in her fifties with brown hair in a bun','rescue':'young blond man','piste':'red-haired man with full beard','tech':'bald older man with grey moustache'}),
 'schweiz':('red','Swiss',{'boss':'older man with white hair and moustache','rescue':'dark-haired man with stubble','piste':'young blond man','tech':'young woman with red braid'}),
 'frankreich':('navy blue','French',{'boss':'woman with dark bob haircut','rescue':'man with black hair and stubble','piste':'man with brown hair and goatee','tech':'bald older man with grey moustache'}),
 'alpen':('red','Tyrolean Austrian',{'boss':'man with brown full beard','rescue':'woman with long brown hair','piste':'young man with black hair','tech':'older woman with grey hair in a bun'}),
 'italien':('green','Italian',{'boss':'woman with long black hair','rescue':'man with dark curly hair and stubble','piste':'man with black hair and goatee','tech':'older man with grey hair and moustache'}),
 'norwegen':('dark blue','Norwegian',{'boss':'woman in her fifties with blonde braid','rescue':'blond man with full beard','piste':'red-haired woman with bob haircut','tech':'older man with white beard'}),
 'rockies':('orange','American from Colorado',{'boss':'man with brown hair and stubble','rescue':'Black woman with braided ponytail','piste':'young blond man','tech':'bald older man with grey full beard'}),
 'kanada':('red','Canadian',{'boss':'woman with long red hair','rescue':'Black man with short hair and goatee','piste':'First Nations woman with black bob haircut','tech':'man with brown full beard'}),
 'anden':('purple','Chilean',{'boss':'man with black hair and moustache','rescue':'woman with black braid','piste':'young man with messy black hair','tech':'older man with grey hair and stubble'}),
 'japan':('teal','Japanese',{'boss':'man in his fifties with short black hair','rescue':'young woman with black bob haircut','piste':'young man with messy black hair','tech':'young woman with ponytail'}),
}
def gen(prompt, seed, out):
    r=subprocess.run(['curl','-s','-m','60','-X','POST',H+'/call/infer','-H','Content-Type: application/json','-d',json.dumps({'data':[prompt,seed,False,512,512,4]})],capture_output=True,text=True).stdout
    eid=json.loads(r)['event_id']
    r=subprocess.run(['curl','-s','-m','120',H+'/call/infer/'+eid],capture_output=True,text=True).stdout
    if 'event: complete' not in r: raise RuntimeError(r[:200])
    url=json.loads(r.split('data: ',1)[1].split('\n')[0])[0]['url']
    subprocess.run(['curl','-s','-m','60','-o',out,url],check=True)
i=0
for lv,(c,reg,ppl) in T.items():
    for role in ['boss','rescue','piste','tech']:
        i+=1; name=f'radio_{lv}_{role}'; out='/tmp/'+name+'.webp'
        if name in done: continue
        p=f"{STYLE}. {reg} {ppl[role]}, {ROLE[role].format(c=c)}"
        for a in range(3):
            try:
                gen(p, 1000+i*7+a, out)
                Image.open(out).convert('RGB').resize((256,256),Image.LANCZOS).save(os.path.join(ICONS,name+'.png'),optimize=True)
                open(DONE,'a').write(name+'\n'); print('ok',name,flush=True); break
            except Exception as e: print('fail',out,str(e)[:120],flush=True); time.sleep(8)
        else: sys.exit(1)
