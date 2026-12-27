export type SiteScope={kind:'all'}|{kind:'sites';ids:readonly string[]};
export const scopeAllowsSite=(s:SiteScope,id:string|null)=>s.kind==='all'||!id||s.ids.includes(id);
