"""Pair spacing by shape: pull a pair together until its closest parts are GAP apart (looking a little up and down)."""
import sys,json
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from PIL import Image,ImageDraw,ImageChops
k,ttf,GAP=sys.argv[1],sys.argv[2],int(sys.argv[3]); f=TTFont(f"{k}/{ttf}"); gs=f.getGlyphSet(); cm=f.getBestCmap(); S=5; H=200
def prof(g):
    p=DecomposingRecordingPen(gs); gs[g].draw(p); im=Image.new("1",(2000//S,1100//S)); cur=[]
    for op,a in p.value:
        if op=="moveTo": cur=[a[0]]
        elif op=="lineTo": cur.append(a[0])
        elif op=="qCurveTo":
            pts=list(a); p0=cur[-1]
            for i,c in enumerate(pts[:-1]):
                e=pts[-1] if i==len(pts)-2 else ((c[0]+pts[i+1][0])/2,(c[1]+pts[i+1][1])/2)
                cur+=[((1-t)**2*p0[0]+2*t*(1-t)*c[0]+t*t*e[0],(1-t)**2*p0[1]+2*t*(1-t)*c[1]+t*t*e[1]) for t in(.25,.5,.75,1)]; p0=e
        elif op=="closePath" and len(cur)>2: ImageDraw.Draw(im).polygon([((x+200)/S,(850-y)/S) for x,y in cur],fill=1)
    w=gs[g].width; px=im.load(); L=[];R_=[]
    for y in range(im.height):
        xs=[x for x in range(im.width) if px[x,y]]; L.append(xs[0]*S-200 if xs else None); R_.append(w-(xs[-1]*S-200) if xs else None)
    D=9 # rows a neighbour may lean over
    dil=lambda a:[min([v for v in a[max(0,i-D):i+D+1] if v is not None],default=None) for i in range(len(a))]
    return dil(L),dil(R_)
skip=set("0123456789 "); ch=[c for c in map(chr,cm) if c not in skip]; seen={}; pr={c:seen.setdefault(cm[ord(c)],None) or seen.__setitem__(cm[ord(c)],prof(cm[ord(c)])) or seen[cm[ord(c)]] for c in ch}
scr=lambda c:"C" if "Ѐ"<=c<="ӿ" else "L" if c.isalpha() else "P"
out={}
for a in ch:
    for b in ch:
        if {scr(a),scr(b)}=={"C","L"} or (scr(a)=="P" and scr(b)=="P"): continue
        g=[x+y for x,y in zip(pr[a][1],pr[b][0]) if x is not None and y is not None]; d=min(g) if g else 200
        v=max(-150,round((GAP-d)/4)*4)
        if v<=-16: out[a+b]=v
json.dump(out,open(f"{k}-kern.json","w"),ensure_ascii=False); print(k,len(out),"pairs",{p:out.get(p) for p in("TA","AV","LT","ГА","ТА","РА","УД")})
