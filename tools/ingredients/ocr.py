# usage: python3 -I ocr.py codes.txt out.jsonl  -- reads OFF image OCR (Google Vision) from the AWS open bucket
import sys,json,gzip,re,urllib.request,concurrent.futures as cf,xml.etree.ElementTree as ET
B='https://openfoodfacts-images.s3.eu-west-3.amazonaws.com/'
def path(c):
    c=c.strip()
    c=c.zfill(13) if len(c)<13 else c
    if len(c)>13: return c
    return f'{c[:3]}/{c[3:6]}/{c[6:9]}/{c[9:]}'
def get(u):
    for i in range(3):
        try: return urllib.request.urlopen(u,timeout=30).read()
        except Exception as e: err=e
    raise err
KW=r'(ingredientes|ingredients|ingrédients|zutaten|ingredienti|ingrediënten|ingrediente|składniki|ingredienser|sastojci|složení|összetevők)'
STOP=r'(informa[cç][aã]o nutricional|declara[cç][aã]o nutricional|valores? nutricionais|nutrition(al)? (information|declaration|facts)|valeurs nutritionnelles|n[äa]hrwert|conservar|conservação|consumir de prefer|best before|modo de prepara|validade|lote|embalado em atmosfera|peso l[ií]quido|distribu[ií]do por|fabricado por|produzido por|e-mail|www\.|\bpor 100 ?g\b|energia\b)'
def extract(t):
    m=re.search(KW+r'\s*[:：]?',t,re.I)
    if not m: return None
    s=t[m.start():]
    s=s.replace('\n',' ')
    e=re.search(STOP,s[15:],re.I)
    s=s[:15+e.start()] if e else s[:900]
    s=re.sub(r'\s+',' ',s).strip(' .;,-')
    body=s[len(m.group(0)):]
    if len(s)<25 or body.count(',')<1 or re.search(r'(na|em) (etiqueta|embalagem)|see (label|pack)',body[:60],re.I): return None
    return s
def one(code):
    p=path(code)
    try:
        x=get(B+'?list-type=2&prefix=data/'+p+'/').decode()
    except Exception as e: return {'code':code,'error':str(e)}
    keys=sorted(set(re.findall(r'<Key>(data/[^<]+?\.json\.gz)</Key>',x)),key=lambda k:-int(re.findall(r'/(\d+)\.json',k)[0]) if re.findall(r'/(\d+)\.json',k) else 0)
    best=None
    for k in keys[:12]:
        try: j=json.loads(gzip.decompress(get(B+k)))
        except Exception: continue
        r=(j.get('responses') or [{}])[0]
        t=(r.get('fullTextAnnotation') or {}).get('text') or ''
        lang=None
        try: lang=r['fullTextAnnotation']['pages'][0]['property']['detectedLanguages'][0]['languageCode']
        except Exception: pass
        ing=extract(t)
        if ing:
            cand={'code':code,'ingredients_ocr':ing,'lang':lang,'image':B+k.replace('.json.gz','.jpg'),'ocr':B+k}
            if best is None or (lang=='pt' and best.get('lang')!='pt'): best=cand
            if lang=='pt': break
    return best or {'code':code,'none':True,'images_checked':len(keys)}
codes=[l.strip() for l in open(sys.argv[1]) if l.strip()]
with open(sys.argv[2],'a') as o, cf.ThreadPoolExecutor(48) as ex:
    for i,r in enumerate(ex.map(one,codes)):
        o.write(json.dumps(r,ensure_ascii=False)+'\n')
        if i%500==0: print(i,flush=True)
