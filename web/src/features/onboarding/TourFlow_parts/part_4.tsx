import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, PenLine, Radar, type LucideIcon } from 'lucide-react';
import { Button, LoadingMark } from '../../../design-system/components';
import '.././TourFlow.css';
import { TourChip } from './part_1';

export const CHIPS_BY_STEP: Record<string, readonly TourChip[]> = {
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
