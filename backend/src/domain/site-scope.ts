import { visibleSiteIds, type Principal } from './authorization.js';
export type SiteScope={kind:'all'}|{kind:'sites';ids:readonly string[]};
export function siteScope(principal:Principal):SiteScope{const v=visibleSiteIds(principal);return v==='all'?{kind:'all'}:{kind:'sites',ids:v};}
export function scopeAllowsSite(scope:SiteScope,siteId:string|null|undefined):boolean{return scope.kind==='all'||!siteId||scope.ids.includes(siteId);}
export function scopeSiteIdsOrNull(scope:SiteScope):readonly string[]|null{return scope.kind==='all'?null:scope.ids;}
export function scopeIds(scope:SiteScope):readonly string[]{return scope.kind==='all'?[]:scope.ids;}
