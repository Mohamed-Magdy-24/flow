import re,pathlib
root=pathlib.Path("web/src/design-system/tokens")
base={}
for f in ["ramp.css","colors.css"]:
 for n,v in re.findall(r"(--[\w-]+)\s*:\s*([^;]+);",(root/f).read_text()): base[n]=v.strip()
def resolve(v,vars,seen=()):
 m=re.fullmatch(r"var\((--[\w-]+)\)",v or "")
 return resolve(vars.get(m.group(1),""),vars,seen+(m.group(1),)) if m and m.group(1) not in seen else v
def lum(h):
 h=h.lstrip("#"); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; c=[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in c]; return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def ratio(a,b):
 la,lb=lum(a),lum(b); return round((max(la,lb)+0.05)/(min(la,lb)+0.05),2)
pairs=[("--color-text","--color-bg"),("--color-text","--color-surface"),("--color-text-muted","--color-bg"),("--color-inverse-text","--color-inverse-bg"),("--color-on-success","--color-success"),("--color-on-danger","--color-danger")]
css=re.sub(r"/\*.*?\*/","",(root/"themes.css").read_text(),flags=re.S)
for sel,body in re.findall(r"([^{}]+)\{([^{}]+)\}",css):
 vars=dict(base); vars.update(dict(re.findall(r"(--[\w-]+)\s*:\s*([^;]+);",body)))
 out=[]
 for fg,bg in pairs:
  a,b=resolve(vars.get(fg),vars),resolve(vars.get(bg),vars)
  if a and b and re.fullmatch(r"#[0-9a-fA-F]{6}",a) and re.fullmatch(r"#[0-9a-fA-F]{6}",b): out.append(f"{fg[8:]}:{ratio(a,b)}")
 print(sel.strip()," ".join(out))
