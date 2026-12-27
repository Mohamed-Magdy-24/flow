import re,pathlib
root=pathlib.Path("web/src/design-system/tokens")
css="\n".join((root/f).read_text() for f in ["ramp.css","colors.css","themes.css"])
vars={}
for name,val in re.findall(r"(--[\w-]+)\s*:\s*([^;]+);",css): vars.setdefault(name,[]).append(val.strip())
def resolve(v,seen=()):
 m=re.fullmatch(r"var\((--[\w-]+)\)",v)
 return resolve(vars[m.group(1)][-1],seen+(m.group(1),)) if m and m.group(1) in vars and m.group(1) not in seen else v
def lum(h):
 h=h.lstrip("#"); rgb=[int(h[i:i+2],16)/255 for i in (0,2,4)]; rgb=[c/12.92 if c<=0.04045 else ((c+0.055)/1.055)**2.4 for c in rgb]; return 0.2126*rgb[0]+0.7152*rgb[1]+0.0722*rgb[2]
def ratio(a,b):
 la,lb=lum(a),lum(b); return (max(la,lb)+0.05)/(min(la,lb)+0.05)
pairs=[("--color-text","--color-bg"),("--color-text","--color-surface"),("--color-text-muted","--color-bg"),("--color-inverse-text","--color-inverse-bg"),("--color-on-success","--color-success"),("--color-on-danger","--color-danger")]
for fg,bg in pairs:
 vals=[]
 for a in vars.get(fg,[]):
  for b in vars.get(bg,[]):
   ra,rb=resolve(a),resolve(b)
   if re.fullmatch(r"#[0-9a-fA-F]{6}",ra) and re.fullmatch(r"#[0-9a-fA-F]{6}",rb): vals.append(round(ratio(ra,rb),2))
 print(fg,"on",bg,"min",min(vals) if vals else None,"all",sorted(set(vals)))
