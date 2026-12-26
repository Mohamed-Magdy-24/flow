import { useQuery } from '@tanstack/react-query';
import { Archive, ArrowLeftRight, Bell, BookOpen, CheckSquare, ChevronDown, ChevronsLeft, FilePlus2, FileText, Files, Home, Mail, PieChart as PieIcon, Landmark, PenLine, Plug, Radar, Search, ShieldCheck, SlidersHorizontal, UserCog, UserRound, Users } from 'lucide-react';
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import { Avatar, FlowMark } from '../../design-system/components';
import { ALL_SITES, useAuth } from '../../shared/auth/AuthContext';
import { queries } from '../../shared/api/queries';
import { useScrollIndicator } from '../../shared/hooks/useScrollIndicator';

export interface NavEntry {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}
