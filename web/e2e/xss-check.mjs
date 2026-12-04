// Manual XSS check: injects script/img payloads into a document and chat, then verifies nothing executes. Needs puppeteer-core, a running API (:4100), web (:5100) and the demo seed.
import puppeteer from 'puppeteer-core';
const API='http://localhost:4100/api/v1', W='http://localhost:5100';
const P1='<img src=x onerror="window.__xss=1">', P2='<script>window.__xss=2</script>', P3='"><svg onload="window.__xss=3">', P4="javascript:window.__xss=4";
const call=async(m,p,t,b)=>{const r=await fetch(API+p,{method:m,headers:{'content-type':'application/json',...(t?{authorization:'Bearer '+t}:{})},body:b?JSON.stringify(b):undefined});const x=await r.text();return {s:r.status,b:x?JSON.parse(x):null};};
const login=async k=>(await call('POST','/auth/login',null,{email:k+'@flow.demo',password:'FlowDemo!2026'})).b.accessToken;
const emp=await login('employee'), cfo=await login('cfo');
const sites=(await call('GET','/sites',emp)).b.items; const f1=sites.find(s=>s.code==='F1');
const d=await call('POST','/documents',emp,{typeCode:'CDV',siteId:f1.id,summary:P1+' summary',amount:'10.00',currency:'EGP',payload:{payee:P2,paymentMethod:'cash',purpose:P3+' '+P4}});
console.log('create',d.s);
const id=d.b.id;
console.log('submit',(await call('POST',`/documents/${id}/submit`,emp,{version:d.b.version})).s);
console.log('chat',(await call('POST',`/documents/${id}/messages`,emp,{body:P1+P2+P3})).s);
console.log('paper',(await call('PUT',`/tracking/documents/${id}/paper`,cfo,{holder:P1,location:P2})).s);
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',defaultViewport:{width:1500,height:1000},args:['--no-sandbox','--disable-dev-shm-usage','--user-data-dir=/tmp/chr-xss-'+process.pid]});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let fired=[];
for(const [key,ar] of [['cfo',false],['cfo',true]]){
  const ctx=await b.createBrowserContext(); const p=await ctx.newPage();
  p.on('dialog',async dg=>{fired.push('dialog');await dg.dismiss();});
  await p.goto(W+'/',{waitUntil:'networkidle0'});
  await p.type('input[type=email],input[name=email]',key+'@flow.demo');await p.type('input[type=password]','FlowDemo!2026');await p.keyboard.press('Enter');await sleep(3000);
  await p.evaluate((ar)=>{const x=[...document.querySelectorAll('button')].find(e=>(e.innerText||'').trim()===(ar?'العربية':'English'));if (x) x.click();},ar);await sleep(1000);
  for(const [n,u] of [['detail','/documents/'+id],['list','/documents'],['board','/approvals']]){
    await p.goto(W+u,{waitUntil:'networkidle0'});await sleep(1800);
    const x=await p.evaluate(()=>window.__xss);const injected=await p.evaluate(()=>[...document.querySelectorAll('img[src=x],svg[onload],script:not([src])')].map(e=>e.outerHTML.slice(0,60)).join(' || '));const txt=await p.evaluate(()=>document.body.innerText.includes('<img src=x'));console.log('literal-text-shown',txt);
    console.log(ar?'AR':'EN',n,'xss-var=',x,'injected-elements=',injected);
    await p.screenshot({path:`/tmp/video/xss-${n}-${ar?'ar':'en'}.png`});
  }
  await ctx.close();
}
console.log('dialogs',fired.length);
await b.close();
