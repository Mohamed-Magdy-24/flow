import { useQuery } from '@tanstack/react-query';
import { iso } from '../../../shared/bidi';
import { ArrowUpRight, CheckCircle2, Inbox, Reply, Send, ThumbsUp } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { AreaChart, Avatar, Badge, EmptyState, ProgressRow, QueryError, SkeletonRows, Sparkline } from '../../../design-system/components';
import { queries } from '../../../shared/api/queries';
import { appLocale } from '../../../shared/format';
import { useAuth } from '../../../shared/auth/AuthContext';
import '.././HomePage.css';

export const monthLabel = (ym: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { month: 'short' }).format(new Date(`${ym}-01T00:00:00`));
