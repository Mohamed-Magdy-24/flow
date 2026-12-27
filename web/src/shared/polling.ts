export class PollingGeneration{private g=0;next(){return ++this.g;}isCurrent(g:number){return g===this.g;}invalidate(){this.g++;}}
export class SignatureCache{private m=new Map<string,string>();seen(k:string,sig:string){if(this.m.get(k)===sig)return true;this.m.set(k,sig);return false;}clear(){this.m.clear();}}
export const isValidPushToken=(t:string)=>/^[A-Za-z0-9:_-]{20,}$/.test(t);
export type AccessPrefill={siteId:string|null;role:string|null;reason:string};
export const accessPrefill=(p:Partial<AccessPrefill>):AccessPrefill=>({siteId:p.siteId??null,role:p.role??null,reason:p.reason??''});
