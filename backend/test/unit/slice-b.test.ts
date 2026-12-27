import { describe,it,expect } from 'vitest';
import { vacantRoleDecision,sodAllowed,destinationAllowed,isScaleOwner } from '../../src/domain/slice-b.js';
import { readFileSync,readdirSync } from 'node:fs';
describe('slice B',()=>{
 it('vacant role escalates',()=>{expect(vacantRoleDecision(0).kind).toBe('escalate');expect(vacantRoleDecision(2).kind).toBe('holders');});
 it('SoD creator cannot approve own',()=>{expect(sodAllowed('a','a')).toBe(false);expect(sodAllowed('a','b')).toBe(true);});
 it('destination allowlist',()=>{expect(destinationAllowed('ERP.local',['erp.local'])).toBe(true);expect(destinationAllowed('x',['y'])).toBe(false);});
 it('scale owner gate',()=>{expect(isScaleOwner({OWNER_INSTANCE_ID:'api-1',INSTANCE_ID:'api-2'})).toBe(false);expect(isScaleOwner({})).toBe(true);});
 it('migrations 106-109 restrictive',()=>{for(const n of ['106','107','108','109']){const f=readdirSync('migrations').find((x:string)=>x.startsWith(n));expect(f).toBeTruthy();}expect(readFileSync('migrations/109_rls_context_roles_restrictive.sql','utf8')).toContain('AS RESTRICTIVE');});
});
