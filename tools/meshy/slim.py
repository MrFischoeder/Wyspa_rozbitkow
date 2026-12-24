# Zmniejsza teksturę GLB, usuwa zbędne obrazy i dokłada same animacje z osobnych plików.
import sys,struct,json,io
from PIL import Image
def load(p):
    b=open(p,'rb').read();n=struct.unpack('<I',b[12:16])[0];return json.loads(b[20:20+n]),b[28+n:]
def view(j,b,i):
    v=j['bufferViews'][i];o=v.get('byteOffset',0);return b[o:o+v['byteLength']]
src,out,size,*anims=sys.argv[1:]
j,b=load(src);chunks=[bytes(view(j,b,i)) for i in range(len(j['bufferViews']))]
for m in j['materials']:
    for k in ('normalTexture','occlusionTexture','emissiveTexture','extensions'): m.pop(k,None)
    m.get('pbrMetallicRoughness',{}).pop('metallicRoughnessTexture',None)
used=j['textures'][j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source']
for i,im in enumerate(j['images']):
    if i!=used: chunks[im['bufferView']]=b'\0';continue
    p=Image.open(io.BytesIO(chunks[im['bufferView']])).convert('RGB');print('tekstura',p.size);p=p.resize((int(size),)*2,Image.LANCZOS);o=io.BytesIO();p.save(o,'JPEG',quality=85,optimize=True);chunks[im['bufferView']]=o.getvalue();im['mimeType']='image/jpeg'
names={n.get('name'):i for i,n in enumerate(j['nodes'])}
keep=[]
for a in anims:
    name,path=a.split('=');k,kb=load(path);an=k['animations'][0];new={'name':name,'channels':[],'samplers':[]};acc={}
    def copy(i):
        if i not in acc:
            c=dict(k['accessors'][i]);v=dict(k['bufferViews'][c['bufferView']]);chunks.append(bytes(view(k,kb,c['bufferView'])));v['buffer']=0;j['bufferViews'].append(v);c['bufferView']=len(j['bufferViews'])-1;j['accessors'].append(c);acc[i]=len(j['accessors'])-1
        return acc[i]
    for c in an['channels']:
        t=c['target'];node=k['nodes'][t['node']]['name']
        if t['path']=='scale' or node not in names: continue
        s=an['samplers'][c['sampler']];new['samplers'].append({'input':copy(s['input']),'output':copy(s['output']),'interpolation':s.get('interpolation','LINEAR')});new['channels'].append({'sampler':len(new['samplers'])-1,'target':{'node':names[node],'path':t['path']}})
    keep.append(new)
if keep: j['animations']=keep
data=b''
for i,c in enumerate(chunks):
    data+=b'\0'*(-len(data)%4);j['bufferViews'][i]['byteOffset']=len(data);j['bufferViews'][i]['byteLength']=len(c);j['bufferViews'][i]['buffer']=0;data+=c
data+=b'\0'*(-len(data)%4);j['buffers']=[{'byteLength':len(data)}]
t=json.dumps(j,separators=(',',':')).encode();t+=b' '*(-len(t)%4)
open(out,'wb').write(struct.pack('<III',0x46546C67,2,28+len(t)+len(data))+struct.pack('<II',len(t),0x4E4F534A)+t+struct.pack('<II',len(data),0x004E4942)+data)
tri=sum(j['accessors'][p['indices']]['count']//3 for m in j['meshes'] for p in m['primitives'])
print('trójkąty',tri,'siatki',sum(len(m['primitives']) for m in j['meshes']),'kości',len(j['skins'][0]['joints']),'KB',(28+len(t)+len(data))//1024,'animacje',[(a['name'],len(a['channels'])) for a in j.get('animations',[])])
print([j['nodes'][i]['name'] for i in j['skins'][0]['joints']])
