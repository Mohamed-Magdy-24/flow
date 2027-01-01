import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '../../../i18n';
import { CyclesPaperRoles, stagesAgree } from './CyclesPaperRoles';

/**
 * The roles belong to the paper, not the approval card - but only when the board agrees with itself.
 * A board whose stages carry different lists keeps them per stage, and the card says so instead of
 * showing one list that would widen access if it were applied.
 */
const matrix = { viewRoleCodes: ['accounts_admin'], editRoleCodes: [], viewUserIds: [], editUserIds: [] };
const stage = (id: string, lists?: typeof matrix) => ({ id, kind: 'sign', label: id, icon: 'circle', posX: 0, posY: 0, ownerKind: 'role', ownerRole: 'cfo', config: lists ? { stagePermissions: lists } : {} });
const paper = (lists?: typeof matrix) => ({ id: 'p', kind: 'paper', label: 'The paper', icon: 'circle', posX: 0, posY: 0, ownerKind: 'none', ownerRole: null, config: lists ? { stagePermissions: lists } : {} });

const show = (nodes: unknown[]) =>
  render(<CyclesPaperRoles node={paper(matrix)} board={{ nodes, edges: [] }} people={[]} roles={['cfo']} roleName={(r: string) => r} nodeUpdate={vi.fn()} />);

describe('the paper card owning the stage roles', () => {
  it('owns them when the stages carry the same lists', () => {
    expect(stagesAgree({ nodes: [stage('a', matrix), stage('b', matrix)] }, paper(matrix))).toBe(true);
    show([stage('a', matrix), stage('b', matrix)]);
    expect(screen.getByText(/These are the roles of the paper/)).toBeTruthy();
  });

  it('says so plainly when the stages differ, instead of showing one list', () => {
    expect(stagesAgree({ nodes: [stage('a'), stage('b', { ...matrix, viewRoleCodes: ['cfo'] })] }, paper(matrix))).toBe(false);
    show([stage('a'), stage('b', { ...matrix, viewRoleCodes: ['cfo'] })]);
    expect(screen.getByText(/each stage keeps its own/)).toBeTruthy();
    expect(screen.queryByText(/These are the roles of the paper/)).toBeNull();
  });

  it('owns them when no stage carries any of its own', () => {
    expect(stagesAgree({ nodes: [stage('a'), stage('b')] }, paper(matrix))).toBe(true);
  });
});
