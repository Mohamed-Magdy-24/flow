import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, PenLine, Radar, type LucideIcon } from 'lucide-react';
import { Button, LoadingMark } from '../../../design-system/components';
import '.././TourFlow.css';
import { TourChip } from './part_1';

export const CHIP_LABEL: Record<TourChip, string> = {
  live: 'tour.chip.live',
  signed: 'tour.chip.signed',
  approved: 'tour.chip.approved',
  locations: 'tour.chip.locations',
};
