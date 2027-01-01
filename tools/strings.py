"""Lists texts in the given script (Cyrillic) still inside the code: python3 tools/strings.py [path...]. Kind: s string, t template, j JSX text."""
import re,sys,glob
CY=re.compile("[А-Яа-яЁё]")
def blank(t):
    hide=lambda m:re.sub(r"[^\n]"," ",m[0])
    t=re.sub(r"/\*.*?\*/",hide,t,flags=re.S); return re.sub(r"(?m)(^|(?<=[\s;{}),]))//[^\n]*",hide,t)
RX=re.compile(r'"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|(?<=[>}])([^<>{}`"]*[А-Яа-яЁё][^<>{}`"]*)(?=[<{])')
def texts(f):
    t=blank(open(f).read())
    for m in RX.finditer(t):
        k=next(i for i in(1,2,3) if m[i] is not None)
        if CY.search(m[k]): yield "stj"[k-1],t.count("\n",0,m.start())+1,m[k].strip(),m.start(k),m.end(k)
if __name__=="__main__":
    fs=sys.argv[1:] or sorted(glob.glob("engine/**/*.ts*",recursive=True))+sorted(f for f in glob.glob("games/*/*.ts*") if "content" not in f)
    for f in fs:
        rows=list(texts(f))
        if rows: print("#",f); [print(f"{l}{k} {s}") for k,l,s,_,_ in rows]
