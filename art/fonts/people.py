"""Fonts that are people: one skeleton, three characters. Writes <name>.svg sheets for `glyphry propose --sheet`."""
import math,sys
R='r'
# unit coordinates: x 0..1 between the outer stems, y 0..1 between the top and bottom lines. A third value rounds the corner.
O=[[(0,0,R),(1,0,R),(1,1,R),(0,1,R),'z']]
L={
 'AА':(1.25,[[(0,1),(.5,0),(1,1)],[(.2,.68),(.8,.68)]],(.5,.14),(.5,.68),(0,1)),
 'BВ':(1.05,[[(0,0),(.88,0,R),(.88,.48,R),(0,.48)],[(0,.48),(1,.48,R),(1,1,R),(0,1),(0,0),(.3,0)]],(0,.2),None,(.05,.8)),
 'CС':(1,[[(1,.24),(1,0,R),(0,0,R),(0,1,R),(1,1,R),(1,.76)]],(.0,.42),None,(.25,.75)),
 'D':(1.05,[[(0,0),(1,0,R),(1,1,R),(0,1),'z']],(0,.25),None,(.05,.7)),
 'EЕ':(.82,[[(1,0),(0,0),(0,1),(1,1)],[(0,.5),(.85,.5)]],(0,.2),None,(.05,.85)),
 'F':(.8,[[(1,0),(0,0),(0,1)],[(0,.5),(.85,.5)]],(0,.2),None,(-.1,.25)),
 'G':(1.05,[[(1,.2),(1,0,R),(0,0,R),(0,1,R),(1,1,R),(1,.58),(.6,.58)]],(0,.42),None,(.25,.75)),
 'HН':(1,[[(0,0),(0,1)],[(1,0),(1,1)],[(0,.5),(1,.5)]],(0,.17),None,(0,1)),
 'IІ':(0,[[(0,0),(0,1)]],(0,.2),None,(-.13,.13)),
 'JЈ':(.85,[[(1,0),(1,1,R),(0,1,R),(0,.68)]],(1,.2),None,(.3,.75)),
 'KК':(1,[[(0,0),(0,1)],[(1,0),(.08,.5),(1,1)]],(0,.2),None,(0,.95)),
 'L':(.8,[[(0,0),(0,1),(1,1)]],(0,.2),None,(.05,.85)),
 'MМ':(1.5,[[(0,1),(0,0),(.5,.62),(1,0),(1,1)]],(.5,.56),None,(0,1)),
 'N':(1.1,[[(0,1),(0,0),(1,1),(1,0)]],(0,.16),None,(0,.95)),
 'OО':(1.1,O,(.5,0),(.5,1),(.28,.72)),
 'PР':(.95,[[(0,1),(0,0),(1,0,R),(1,.56,R),(0,.56)]],(0,.2),None,(-.1,.25)),
 'Q':(1.1,O+[[(.62,.66),(1.06,1.06)]],(.5,0),None,(.2,.6)),
 'R':(1,[[(0,1),(0,0),(.95,0,R),(.95,.54,R),(0,.54)],[(.45,.54),(1,1)]],(0,.2),None,(0,.97)),
 'S':(.95,[[(1,.22),(1,0,R),(0,0,R),(0,.5,R),(1,.5,R),(1,1,R),(0,1,R),(0,.78)]],(.5,0),(.5,1),(.25,.75)),
 'TТ':(1.15,[[(0,0),(1,0)],[(.5,0),(.5,1)]],(.5,.03),(.5,.3),(.37,.63)),
 'U':(1.05,[[(0,0),(0,1,R),(1,1,R),(1,0)]],(0,.17),None,(.28,.72)),
 'V':(1.25,[[(0,0),(.5,1),(1,0)]],(.5,.74),None,(.4,.6)),
 'W':(1.75,[[(0,0),(.25,1),(.5,.15),(.75,1),(1,0)]],(.5,.24),None,(.25,.75)),
 'XХ':(1.15,[[(0,0),(1,1)],[(1,0),(0,1)]],(.5,.45),None,(0,1)),
 'Y':(1.2,[[(0,0),(.5,.52),(1,0)],[(.5,.52),(.5,1)]],(.5,.5),None,(.38,.62)),
 'Z':(1,[[(0,0),(1,0),(0,1),(1,1)]],(.5,0),(.5,1),(.2,.8)),
 'Б':(.95,[[(.92,0),(0,0),(0,1),(1,1,R),(1,.44,R),(0,.44)]],(0,.2),None,(.05,.75)),
 'Г':(.8,[[(1,0),(0,0),(0,1)]],(0,.2),None,(-.1,.25)),
 'Д':(1.3,[[(.16,.84),(.32,0),(.84,0),(.84,.84)],[(0,1),(0,.84),(1,.84),(1,1)]],(.58,0),(.5,.84),(0,1)),
 'Ё':(.82,[[(1,0),(0,0),(0,1),(1,1)],[(0,.5),(.85,.5)]],(.5,-.33),(0,.24),(.05,.85)),
 'Ж':(1.75,[[(.5,0),(.5,1)],[(0,0),(.46,.5),(0,1)],[(1,0),(.54,.5),(1,1)]],(.5,.2),None,(.02,.98)),
 'З':(.95,[[(0,.2),(0,0,R),(.94,0,R),(.94,.48,R),(.35,.48)],[(.42,.48),(1,.48,R),(1,1,R),(0,1,R),(0,.8)]],(.5,0),(.5,1),(.25,.75)),
 'И':(1.1,[[(0,0),(0,1),(1,0),(1,1)]],(1,.3),None,(0,1)),
 'Й':(1.1,[[(0,0),(0,1),(1,0),(1,1)]],(1,.3),None,(0,1)),
 'Л':(1.15,[[(0,1),(.28,0),(1,0),(1,1)]],(1,.14),None,(0,1)),
 'П':(1.05,[[(0,1),(0,0),(1,0),(1,1)]],(0,.14),None,(0,1)),
 'У':(1.15,[[(0,0),(.5,.55)],[(1,0),(.5,.72),(.34,1,R),(.05,1)]],(.52,.55),None,(.1,.4)),
 'Ф':(1.5,[[(.5,0),(.5,1)],[(0,.14,R),(1,.14,R),(1,.76,R),(0,.76,R),'z']],(.5,.14),(.5,.46),(.42,.58)),
 'Ц':(1.05,[[(0,0),(0,.9),(1.22,.9),(1.22,1.12)],[(1,0),(1,.9)]],(0,.17),None,(.1,.72)),
 'Ч':(1,[[(0,0),(0,.56,R),(1,.56)],[(1,0),(1,1)]],(1,.17),None,(.87,1.13)),
 'Ш':(1.65,[[(0,0),(0,1),(1,1),(1,0)],[(.5,0),(.5,1)]],(.5,.17),None,(.15,.85)),
 'Щ':(1.65,[[(0,0),(0,.9),(1.14,.9),(1.14,1.12)],[(1,0),(1,.9)],[(.5,0),(.5,.9)]],(.5,.17),None,(.1,.78)),
 'Ъ':(1.15,[[(0,0),(.25,0),(.25,1),(1,1,R),(1,.46,R),(.25,.46)]],(.25,.14),None,(.3,.8)),
 'Ы':(1.75,[[(0,0),(0,1),(.56,1,R),(.56,.46,R),(0,.46)],[(1,0),(1,1)]],(1,.2),None,(.1,1)),
 'Ь':(.95,[[(0,0),(0,1),(1,1,R),(1,.46,R),(0,.46)]],(0,.2),None,(.05,.75)),
 'Э':(1,[[(0,.24),(0,0,R),(1,0,R),(1,1,R),(0,1,R),(0,.76)],[(.4,.5),(1,.5)]],(1,.3),None,(.25,.75)),
 'Ю':(1.65,[[(0,0),(0,1)],[(0,.5),(.42,.5)],[(.42,0,R),(1,0,R),(1,1,R),(.42,1,R),'z']],(.71,0),(.71,1),(0,.71)),
 'Я':(1,[[(1,1),(1,0),(.05,0,R),(.05,.54,R),(1,.54)],[(.55,.54),(0,1)]],(1,.2),None,(.03,1)),
 '0':(1,O,(.5,0),(.5,1),(.28,.72)),
 '1':(.5,[[(0,.2),(.9,0),(.9,1)]],(.9,.24),None,(.65,1.15)),
 '2':(1,[[(0,.22),(0,0,R),(1,0,R),(1,.5,R),(0,1),(1,1)]],(.5,0),(.5,1),(.15,.85)),
 '3':(1,[[(0,.2),(0,0,R),(.94,0,R),(.94,.48,R),(.35,.48)],[(.42,.48),(1,.48,R),(1,1,R),(0,1,R),(0,.8)]],(.5,0),(.5,1),(.25,.75)),
 '4':(1,[[(.5,0),(0,.68),(1.05,.68)],[(.78,.3),(.78,1)]],(.3,.3),(.4,.68),(.65,.91)),
 '5':(1,[[(.95,0),(.05,0),(.05,.44),(1,.44,R),(1,1,R),(0,1,R),(0,.8)]],(.5,0),(.5,1),(.25,.75)),
 '6':(1,[[(1,.18),(1,0,R),(0,0,R),(0,1,R),(1,1,R),(1,.46,R),(0,.46)]],(.5,0),(.5,1),(.25,.75)),
 '7':(1,[[(0,0),(1,0),(.35,1)]],(.5,0),(.55,.7),(.22,.48)),
 '8':(1,[[(.06,0,R),(.94,0,R),(.94,.48,R),(.06,.48,R),'z'],[(0,.48,R),(1,.48,R),(1,1,R),(0,1,R),'z']],(.5,0),(.5,1),(.25,.75)),
 '9':(1,[[(0,.82),(0,1,R),(1,1,R),(1,0,R),(0,0,R),(0,.54,R),(1,.54)]],(.5,0),(.5,1),(.25,.75)),
 '!':(0,[[(0,0),(0,.58)],[(0,1),(0,1.001)]],(0,.14),None,(-.13,.13)),
 '?':(.9,[[(0,.2),(0,0,R),(1,0,R),(1,.46,R),(.5,.46),(.5,.62)],[(.5,1),(.5,1.001)]],(.5,0),None,(.38,.62)),
 '.':(0,[[(0,1),(0,1.001)]],None,None,()),
 ',':(0,[[(0,.92),(0,1.28)]],None,None,()),
 ':':(0,[[(0,.38),(0,.381)],[(0,1),(0,1.001)]],None,None,()),
 '-–':(.5,[[(0,.52),(1,.52)]],None,None,()),
 "'’":(0,[[(0,0),(0,.16)]],None,None,()),
}
W='fill="#fff"'; K='fill="#000"'
def line(d,w,c='#000',cap='round'): return f'<path fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="{cap}" stroke-linejoin="round" d="{d}"/>'
def eye(x,y,r,dx,dy,p): return f'<circle cx="{x}" cy="{y}" r="{r+20}" {K}/><circle cx="{x}" cy="{y}" r="{r}" {W}/><circle cx="{x+dx}" cy="{y+dy}" r="{p}" {K}/><circle cx="{x+dx-p*.35:.1f}" cy="{y+dy-p*.35:.1f}" r="{p*.3:.1f}" {W}/>'
P={
 # Auntie Bun: round, soft, delighted to see you.
 'bun':dict(family='Auntie Bun',t=168,w=300,rad=1,cap='round',join='round',side=40,legs=None,
   eyes=eye(-62,0,57,9,6,33)+eye(62,0,57,9,6,33),mouth=line('M-46 -12Q0 46 46 -12',20,'#fff'),drop=112,tilt=0),
 # Mister Grump: square shoulders, heavy lids, not impressed.
 'grump':dict(family='Mister Grump',t=158,w=318,rad=.2,cap='butt',join='miter',side=34,legs=None,
   eyes=eye(-60,4,50,10,14,24)+eye(60,4,50,-10,14,24)+f'<path {K} d="M-140 -74H140V-30L0 22L-140 -30Z"/>',mouth=line('M-46 16Q0 -26 46 16',20,'#fff'),drop=112,tilt=0),
 # Cousin Fizz: skinny, wide awake, already leaving for the next party.
 'fizz':dict(family='Cousin Fizz',t=124,w=300,rad=.75,cap='round',join='round',side=44,legs=1,
   eyes=eye(-64,4,62,16,-10,24)+eye(60,-8,48,10,-14,20),mouth=f'<path {W} d="M-36 -14H36Q32 40 0 40Q-32 40 -36 -14Z"/>',drop=126,tilt=3.2),
}
# The same man at his own party: one smile later. In M and V a full smile would break the point of the letter.
P['party']={**P['grump'],'family':'Mister Grump Party','mouth':f'<path {W} d="M-50 -14H50Q44 42 0 42Q-44 42 -50 -14Z"/>','small':('MМ','V')}
def rounded(pts,sx,sy,x0,y0,rad):
    closed=pts[-1]=='z'; p=[q for q in pts if q!='z']; n=len(p); xy=[(x0+q[0]*sx,y0+q[1]*sy) for q in p]; f=lambda a:f'{a[0]:.1f} {a[1]:.1f}'
    rd=[len(q)>2 for q in p]; d=[]
    def seg(i):  # entry, exit and corner of vertex i
        v=xy[i]
        if not rd[i]: return v,v,None
        a,b=xy[i-1],xy[(i+1)%n]; out=[]
        la,lb=math.dist(v,a),math.dist(v,b); ca=la*(.5 if rd[i-1] else .96); cb=lb*(.5 if rd[(i+1)%n] else .96)
        # An ellipse corner for the round people, a circular one for the square ones.
        ra,rb=ca*rad,cb*rad
        if rad>=.5: ra,rb=min(ra,rb*1.25),min(rb,ra*1.25) # taller than that and U turns into V
        if rad<.5: ra=rb=min(ca,cb,260*rad)
        return tuple(v[k]+(a[k]-v[k])*ra/la for k in(0,1)),tuple(v[k]+(b[k]-v[k])*rb/lb for k in(0,1)),v
    for i in range(n):
        a,b,c=seg(i); d.append(('M' if not i else 'L')+f(a))
        if c: k=.56; d.append('C'+f([a[j]+(c[j]-a[j])*k for j in(0,1)])+' '+f([b[j]+(c[j]-b[j])*k for j in(0,1)])+' '+f(b))
    return ''.join(d)+('Z' if closed else '')
# Ц and Щ stand on the same line as Ш, only the tail goes below it. Fizz keeps the raised bar of L: he has legs there.
LEVEL={'Ц':[[(0,0),(0,1),(1.22,1),(1.22,1.2)],[(1,0),(1,.98)]],
 'Щ':[[(0,0),(0,1),(1.14,1),(1.14,1.2)],[(1,0),(1,.98)],[(.5,0),(.5,.98)]]}
EXT=152 # how far a face reaches from its middle
def sheet(name,**over):
    s={**P[name],**over}; t=s['t']; out=[]; X=Y=0
    defs=f'<g id="eyes">{s["eyes"]}</g><g id="mouth">{s["mouth"]}</g>'
    if s['legs']: defs+=f'<g id="leg">{line("M0 -40V96",34)}<path {K} d="M-22 118V92Q0 70 20 84Q52 92 52 118Z"/></g>'
    extra=s.get('extra',''); defs+=extra
    for n,(chars,(w,strokes,e,m,feet)) in enumerate(L.items()):
        if not s['legs'] and chars in LEVEL: strokes=LEVEL[chars] if s['cap']=='round' else [[(q[0],1.36) if q[1]==1.2 else q for q in l] for l in LEVEL[chars]] # a square end adds no length
        sx=s['w']*w; sy=700-t; digit=chars in '0123456789'
        if len(feet)==2 and (feet[1]-feet[0])*(sx or 300)<80: c=sum(feet)/2; feet=(c-40/(sx or 300),c+40/(sx or 300)) # shoes need room
        ready=[]
        for l in strokes:
            l=list(l); sq=s['cap']!='round' and not(len(l)==2 and abs(l[1][1]-l[0][1])<.01 and l[0][0]==l[1][0])
            if sq and l[-1]!='z':
                # A square person ends flat: stems and arms reach the edge, loose ends of curves stay short, diagonals run past it.
                for a,c in((0,1),(-1,-2)):
                    (px,py),(qx,qy)=l[a][:2],l[c][:2]; dx,dy=(px-qx)*(sx or 1),(py-qy)*sy; n=math.hypot(dx,dy)
                    flat=py in(0,1) if abs(dx)<1 else abs(dy)<1 or py in(0,1)
                    k=(t/2-6 if abs(dy)<1 else t/2+20 if abs(dx)<1 else t)/n if flat else 0 # never end exactly on another edge
                    l[a]=(px+dx*k/(sx or 1),py+dy*k/sy)
            ready.append(l)
        ink=strokes; strokes=ready
        xs=[q[0] for l in strokes for q in l if q!='z']; lo,hi=min(xs)*sx,max(xs)*sx
        if s['cap']!='round' and sx:
            lo,hi=1e9,-1e9
            for l in ink:
                for n_,q in enumerate(l):
                    if q=='z': continue
                    out_=0 # a diagonal cut flat at the line is wider than the stroke
                    for c in (l[1:2] if n_==0 else l[-2:-1] if n_==len(l)-1 else []):
                        if c!='z' and q[1] in(0,1) and len(q)==2 and abs(c[1]-q[1])>.05 and len(c)==2: m_=abs(c[0]-q[0])*sx/(abs(c[1]-q[1])*sy); out_=max(out_,t/2*(m_+math.hypot(1,m_)-1)+4)
                    lo=min(lo,q[0]*sx-out_); hi=max(hi,q[0]*sx+out_)
        pad=t/2+s['side']; 
        if e and w==0: pad=max(pad,EXT)
        if e: lo=min(lo,e[0]*sx-max(0,EXT-pad)); hi=max(hi,e[0]*sx+max(0,EXT-pad))
        if s['legs'] and feet: lo=min(lo,min(feet)*(sx or 300)-22+pad-8) ; hi=max(hi,max(feet)*(sx or 300)+66-pad+8)
        x0=pad-lo; adv=round(hi-lo+2*pad)
        if digit: full=round(s['w']+2*pad+(20 if s['legs'] else 0)); x0+=(full-adv)/2; adv=full
        y0=t/2; at=lambda q:(x0+q[0]*(sx or 300),y0+q[1]*sy); b=[]
        for l in strokes:
            dot=len(l)==2 and l[0][0]==l[1][0] and abs(l[1][1]-l[0][1])<.01
            if dot:
                x,y=at(l[0]); b.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{t*.56:.1f}"/>' if s['cap']=='round' else f'<rect x="{x-t/2:.1f}" y="{y-t/2:.1f}" width="{t}" height="{t}"/>'); continue
            bevel=chars in 'Z274'
            b.append(f'<path fill="none" stroke="#000" stroke-width="{t}" stroke-linecap="{s["cap"]}" stroke-linejoin="{s["join"]}" stroke-miterlimit="{1.6 if bevel else 5}" d="{rounded(l,sx,sy,x0,y0,s["rad"])}"/>')
        if s['cap']!='round': b.append(f'<path {W} d="M-900 -900H2900V0H-900ZM-900 700H2900V1600H-900Z"/>' if chars not in 'ДЦЩ,Q' else f'<path {W} d="M-900 -900H2900V0H-900Z"/>')
        if chars=='Й':
            cx=x0+sx/2; b.append(line(f'M{cx-88:.0f} -96Q{cx:.0f} -18 {cx+88:.0f} -96',60) if s['cap']=='round' else f'<path d="M{cx-120:.0f} -104H{cx-50:.0f}V-78H{cx+50:.0f}V-104H{cx+120:.0f}V-28H{cx-120:.0f}Z"/>')
        if s['legs']: b+= [f'<use href="#leg" x="{at((f,1))[0]:.1f}" y="700"/>' for f in feet]
        if e:
            ex,ey=at(e); ey=max(ey,-42) if chars=='Ё' else min(max(ey,70),600)
            if chars=='Ё': ey=-58; b.append(f'<rect x="{ex-70:.1f}" y="-50" width="140" height="80"/>')
            b.append(f'<use href="#eyes" x="{ex:.1f}" y="{ey:.1f}"/>')
            mx,my=at(m) if m else (ex,ey+s['drop'])
            if chars not in '?': b.append(f'<use href="#mouth" transform="translate({mx:.1f} {my-14:.1f}) scale(.5)"/>' if chars in s.get('small',()) else f'<use href="#mouth" x="{mx:.1f}" y="{my:.1f}"/>')
        g=f'<g data-chars="{chars}" data-width="{adv}" transform="translate({X} {Y})">{"".join(b)}</g>'
        out.append(g); X+=adv+60
        if X>7000: X=0; Y+=1150
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -150 7600 {Y+1100}"><defs>{defs}</defs>\n'+'\n'.join(out)+'\n</svg>\n'
if __name__=='__main__':
    for n in P: open(f'{n}.svg','w').write(sheet(n)); print(n,P[n]['family'],sep=':')
