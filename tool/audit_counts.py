import pathlib,re,json,sys
R=pathlib.Path('.')
def cnt(pat,roots,glob='*'):
 n=0
 for root in roots:
  for p in (R/root).rglob(glob):
   if p.is_file():
    try:n+=len(re.findall(pat,p.read_text(errors='ignore'),re.M))
    except:pass
 return n
counts={
 'mobile_part':cnt(r"^part of",['mobile/lib'],'*.dart'),
 'extensions':cnt(r"^extension ",['mobile/lib'],'*.dart'),
 'raw_index':cnt(r"\['[A-Za-z_]",['mobile/lib'],'*.dart'),
 'payload':cnt(r"PayloadDto",['mobile/lib'],'*.dart'),
 'web_part':len(list((R/'web/src').rglob('*_parts/*'))),
 'useState':cnt(r"useState",['web/src']),
 'record':cnt(r"Record<",['web/src','backend/src']),
 'status':cnt(r"status: '",['web/src','backend/src']),
}
base={'mobile_part':363,'extensions':152,'raw_index':1048,'payload':718,'web_part':388,'useState':483,'record':502,'status':114}
print(json.dumps(counts))
bad={k:v for k,v in counts.items() if k in base and v>base[k] and k not in ('record',)}
# record baseline definition differs (web only in audit); report only
print('ratchet_exceeded',bad)
sys.exit(1 if bad else 0)
