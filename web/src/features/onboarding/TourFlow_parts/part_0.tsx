import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, PenLine, Radar, type LucideIcon } from 'lucide-react';
import { Button, LoadingMark } from '../../../design-system/components';
import '.././TourFlow.css';

export interface TourStep {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  /** Deep link for this step; the button opens the exact screen to configure. */
  route?: string;
  actionLabel?: string;
}
