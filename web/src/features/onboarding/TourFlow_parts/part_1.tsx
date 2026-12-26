import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, PenLine, Radar, type LucideIcon } from 'lucide-react';
import { Button, LoadingMark } from '../../../design-system/components';
import '.././TourFlow.css';

export type TourChip = 'live' | 'signed' | 'approved' | 'locations';
