export type VacantRoleDecision={kind:'holders',count:number}|{kind:'escalate',fallbackRole:string,reason:'vacant'};
export function vacantRoleDecision(holderCount:number,fallbackRole='administrator'):VacantRoleDecision{return holderCount>0?{kind:'holders',count:holderCount}:{kind:'escalate',fallbackRole,reason:'vacant'};}
export function sodAllowed(creatorId:string,actorId:string,action='approve'):boolean{return action!=='approve'||creatorId!==actorId;}
export function destinationAllowed(host:string,allowlist:readonly string[]):boolean{return allowlist.map(h=>h.toLowerCase()).includes(host.toLowerCase());}
export interface ScaleOwnerEnv{OWNER_INSTANCE_ID?:string;INSTANCE_ID?:string;HOSTNAME?:string}
export function isScaleOwner(env:ScaleOwnerEnv):boolean{const o=env.OWNER_INSTANCE_ID;return !o||o===(env.INSTANCE_ID??env.HOSTNAME);}
