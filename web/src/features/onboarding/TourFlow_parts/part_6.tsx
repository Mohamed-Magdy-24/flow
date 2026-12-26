import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, PenLine, Radar, type LucideIcon } from 'lucide-react';
import { Button, LoadingMark } from '../../../design-system/components';
import '.././TourFlow.css';
import { TourChip } from './part_1';
import { CHIPS_BY_STEP } from './part_4';
import { CHIP_ROTATION } from './part_5';

export function chipsFor(stepId: string, index: number): readonly TourChip[] {
  return (
    CHIPS_BY_STEP[stepId] ??
    [0, 1, 2].map((offset) => CHIP_ROTATION[(index + offset) % CHIP_ROTATION.length]!)
  );
}
