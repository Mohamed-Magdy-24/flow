/** Tour steps and the floating chips each step shows. */
import { CheckCircle2, MapPin, PenLine, Radar, type LucideIcon } from 'lucide-react';

export interface TourStep {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  /** Deep link for this step; the button opens the exact screen to configure. */
  route?: string;
  actionLabel?: string;
}

export type TourChip = 'live' | 'signed' | 'approved' | 'locations';

export const CHIP_ICON: { [K in TourChip]: LucideIcon } = {
  live: Radar,
  signed: PenLine,
  approved: CheckCircle2,
  locations: MapPin,
};

export const CHIP_LABEL: { [K in TourChip]: string } = {
  live: 'tour.chip.live',
  signed: 'tour.chip.signed',
  approved: 'tour.chip.approved',
  locations: 'tour.chip.locations',
};

export const CHIPS_BY_STEP: { [stepId: string]: readonly TourChip[] } = {
  welcome: ['live', 'signed', 'approved'],
  intro: ['live', 'approved', 'signed'],
  cycle: ['live', 'approved', 'signed'],
  cycles: ['live', 'approved', 'signed'],
  privacy: ['locations', 'live', 'approved'],
  location: ['locations', 'live', 'approved'],
  locations: ['locations', 'approved', 'live'],
  departments: ['locations', 'live', 'approved'],
  usersRoles: ['locations', 'approved', 'live'],
  users: ['locations', 'approved', 'live'],
  roles: ['locations', 'approved', 'signed'],
  access: ['locations', 'approved', 'live'],
  paperPermissions: ['locations', 'signed', 'approved'],
  documentTypesCycles: ['approved', 'signed', 'live'],
  documentTypes: ['signed', 'approved', 'live'],
  signatures: ['signed', 'approved', 'live'],
  approvals: ['approved', 'signed', 'live'],
  integrations: ['live', 'signed', 'approved'],
  portal: ['live', 'signed', 'approved'],
  tracking: ['live', 'approved', 'signed'],
  monitoring: ['live', 'approved', 'locations'],
  archive: ['signed', 'approved', 'locations'],
  ready: ['approved', 'signed', 'live'],
};

export const CHIP_ROTATION: readonly TourChip[] = ['live', 'signed', 'approved', 'locations'];

export function chipsFor(stepId: string, index: number): readonly TourChip[] {
  return (
    CHIPS_BY_STEP[stepId] ??
    [0, 1, 2].map((offset) => CHIP_ROTATION[(index + offset) % CHIP_ROTATION.length]!)
  );
}
