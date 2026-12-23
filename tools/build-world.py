"""Compile GeoNames exports offline. See world/README.md for inputs and attribution."""
import collections, heapq, json, math, re, sys, zipfile
from pathlib import Path
src=Path(sys.argv[1])
out=Path(__file__).resolve().parents[1]/'world'
exclude=set('AI AQ AS AW AX BL BM BQ BV CC CK CW CX EH FK FO GF GG GI GL GP GS GU HK HM IM IO JE KY MF MO MP MQ MS NC NF NU PF PM PN PR RE SH SJ SX TC TF TK TW UM VG VI WF XK YT CS AN'.split())
def rows(name):
    for raw in (src/name).open():
        if not raw.startswith('#'): yield raw.rstrip('\n').split('\t')
def clean(s):
    return re.sub(r'[<>&\x00-\x1f]','',s).strip()
def write(name,obj):
    (out/(name+'.json')).write_text(json.dumps(obj,ensure_ascii=False,separators=(',',':')))
countries={r[0]:[clean(r[4]),r[10],r[15].split(',')[0].split('-')[0] or 'en'] for r in rows('countryInfo.txt') if r[0] not in exclude}
for cc,lang in dict(IN='hi',SG='zh',VA='it',PH='fil',ET='am',ZA='zu',PK='ur',CH='de',KE='sw',TW='zh').items():
    if cc in countries:countries[cc][2]=lang
india=dict(s.split(':') for s in '16:mr 28:bn 26:bn 40:te 25:ta 29:ne 23:pa 22:ta 21:or 13:ml 19:kn 12:ur 09:gu 33:kok 03:as 02:te 17:mni 14:ml 05:pa 38:hi 41:bo 11:hi 07:hi 15:hi'.split())
def language(key):
    if key.startswith('IN.'):return india.get(key[3:],'hi')
    if key=='CA.10':return 'fr'
    return countries[key[:2]][2]
regions={k:(id,n,en) for k,n,en,id in rows('admin1CodesASCII.txt') if k[:2] in countries}
for cc in countries:
    if not any(k[:2]==cc for k in regions): regions[cc+'.ALL']=('',countries[cc][0],countries[cc][0])
def region(r):
    cc=r[8]
    return cc+'.ALL' if cc in ('SG','VA') else cc+'.'+r[10]
cities=collections.defaultdict(list)
for r in rows('cities500.txt'):
    key=region(r)
    if key in regions and r[7] not in ('PPLX','PPLH','PPLQ'):
        cities[key].append((int(r[14]),r[0],r[1],r[2],float(r[4]),float(r[5]),r[7]))
selected={}
for key,places in cities.items():
    for i,(pop,id,n,en,x,y,code) in enumerate(sorted(places,reverse=True)):
        if (i==0 and pop>=5000) or pop>=500000 or code=='PPLC' or (key[:2]=='IN' and pop>=150000) or id in ['1275339','1259229','1264527','1273294','5128581']:
            selected[id]=(key,(id,n,en),x,y)
print('Catalogue',len(countries),len(regions),len(selected),flush=True)
grid=collections.defaultdict(list)
for id,(key,_,x,y) in selected.items():
    for dx in range(-1,2):
        for dy in range(-2,3):grid[key,math.floor(x*4)+dx,math.floor(y*4)+dy].append((id,x,y,math.cos(math.radians(x))))
pools=collections.defaultdict(list)
def add(key,score,place):
    heap=pools[key]
    if len(heap)<65: heapq.heappush(heap,(score,place))
    elif score>heap[0][0]:heapq.heapreplace(heap,(score,place))
landmarks=dict(s.split(':') for s in 'MUS:tower CSTL:fort FT:fort PRK:park ZOO:park MNMT:gate PAL:fort THTR:tower BLDG:tower UNIV:tower STDM:park TOWR:tower TMPL:temple CH:temple BRG:bridge BCH:beach GDN:park RSTN:train MKT:house LIBR:tower SQ:house'.split())
def extract():
    with zipfile.ZipFile(src/'all.zip').open('allCountries.txt') as f:
        for line in f:
            r=line.split(b'\t')
            if r[6] not in (b'P',b'S',b'L',b'T'):continue
            feat=r[7].decode()
            if feat not in landmarks and feat not in ('PPL','PPLA','PPLC','PPLA2','PPLA3','PPLX','PPLA4','PPLS','ISL','MT','HLL','LCTY'):continue
            k=r[8].decode()
            key=k+'.ALL' if k in ('SG','VA') else k+'.'+r[10].decode()
            if key not in regions:continue
            en=clean(r[2].decode())
            if not en or len(en)>28:continue
            pop=int(r[14] or 0)
            place=(r[0].decode(),clean(r[1].decode()),en,landmarks.get(feat,''))
            add(key,(3 if pop else 2 if feat in landmarks else 1,pop,-len(en)),place)
            x,y=float(r[4]),float(r[5])
            for id,cx,cy,cos in grid.get((key,math.floor(x*4),math.floor(y*4)),()):
                dist=((x-cx)**2+((y-cy)*cos)**2)**.5*111
                if dist>24 or id==place[0]:continue
                priority=5 if feat in ('MUS','CSTL','FT','MNMT','PAL','TOWR','ZOO','BRG','STDM','GDN','BCH') else 2 if feat in landmarks or feat=='PPLX' else 0
                add(id,priority-0.54*dist-len(en)*0.06,place)
if not (src/'pools.json').exists():
    extract()
    (src/'pools.json').write_text(json.dumps({k:[v for _,v in sorted(p,reverse=True)] for k,p in pools.items()}))
pools=json.loads((src/'pools.json').read_text())
# Sparse city boundaries often omit the surrounding suburbs. Include nearby
# places in the same country, even when they use a different admin code.
if not (src/'nearby.json').exists():
    targets={rec[0].encode():k for k,rec in regions.items() if len(pools.get(k,[]))<45}
    centers={k:(key[:2],x,y) for k,(key,_,x,y) in selected.items() if len(pools.get(k,[]))<45}
    with zipfile.ZipFile(src/'all.zip').open('allCountries.txt') as f:
        for line in f:
            id=line.split(b'\t',1)[0]
            if id in targets:
                k=targets.pop(id)
                r=line.split(b'\t')
                centers[k]=(k[:2],float(r[4]),float(r[5]))
                if not targets: break
    near=collections.defaultdict(list)
    for k,(cc,x,y) in centers.items():
        for dx in range(-1,2):
            for dy in range(-3,4):
                near[cc.encode(),math.floor(x*2)+dx,math.floor(y*2)+dy].append((k,x,y,math.cos(math.radians(x))))
    extras=collections.defaultdict(list)
    with zipfile.ZipFile(src/'all.zip').open('allCountries.txt') as f:
        for line in f:
            r=line.split(b'\t')
            if r[6] not in (b'P',b'S',b'L',b'T',b'H'):continue
            x,y=float(r[4]),float(r[5])
            candidates=near.get((r[8],math.floor(x*2),math.floor(y*2)))
            if not candidates:continue
            feat=r[7].decode()
            if feat not in landmarks and feat not in ('PPL','PPLA','PPLC','PPLA2','PPLA3','PPLX','PPLA4','PPLS','ISL','MT','HLL','LCTY','AIRP','SCH','LK','BAY','CAPE','HBR','PLAZA','MAR','RESV','PK'):continue
            en=clean(r[2].decode())
            if not en or len(en)>28:continue
            for k,cx,cy,cos in candidates:
                dist=((x-cx)**2+((y-cy)*cos)**2)**.5*111
                if dist>35 or k==r[0].decode():continue
                p=(-dist,[r[0].decode(),clean(r[1].decode()),en,landmarks.get(feat,'')])
                if len(extras[k])<90:heapq.heappush(extras[k],p)
                elif p>extras[k][0]:heapq.heapreplace(extras[k],p)
    (src/'nearby.json').write_text(json.dumps({k:[v for _,v in sorted(p,reverse=True)] for k,p in extras.items()}))
for k,v in json.loads((src/'nearby.json').read_text()).items():
    pools.setdefault(k,[]).extend(v)
needed={}
for k,record in list(regions.items())+[(id,r[1]) for id,r in selected.items()]:
    lang=language(k if k in regions else selected[k][0])
    for p in [record]+pools.get(k,[]):needed[p[0].encode()]=lang.encode()
alts={}
if not (src/'alts-nearby.json').exists():
    with zipfile.ZipFile(src/'names.zip').open('alternateNamesV2.txt') as f:
        for raw in f:
            r=raw.split(b'\t')
            if r[1] not in needed or r[2] not in (b'en',needed[r[1]]) or r[6] or r[7]:continue
            name=clean(r[3].decode())
            if not name or len(name)>32:continue
            key=(r[1]+r[2]).decode()
            if key not in alts or r[4]:alts[key]=name
    (src/'alts-nearby.json').write_text(json.dumps(alts))
alts=json.loads((src/'alts-nearby.json').read_text())
def pair(p,lang):
    id,n,en=p[:3]
    eng=alts.get(id+'en',clean(en))
    return [eng,alts.get(id+lang,clean(n))] if lang!='en' else [eng,eng]
custom=json.loads((out/'featured.json').read_text())
for cc in countries:
    result={}
    def make(k,key,rec):
        lang=language(key)
        title,local=pair(rec,lang)
        data=custom.get(k,{})
        places=data.get('places',[])[:]
        seen={p[0].casefold() for p in places}
        for p in pools.get(k,[]):
            en,n=pair(p,lang)
            if en.casefold() in seen or len(places)>=36:continue
            seen.add(en.casefold())
            places.append([en,n if n!=en else '',p[3]])
        result[k]=[key,data.get('title',title),data.get('local',local),lang,places]
    for key,rec in regions.items():
        if key[:2]==cc:make(key,key,rec)
    for id,(key,rec,x,y) in selected.items():
        if key[:2]==cc:make(id,key,rec)
    write(cc,result)
write('countries',countries)
