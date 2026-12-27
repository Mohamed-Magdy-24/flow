import { type ReactNode } from 'react';

export interface NavEntry {
  to: string;
  label: string;
  icon: ReactNode;
  badge?: number;
}
