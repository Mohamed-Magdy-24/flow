import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, Dialog, EmptyState, Input, PasswordInput, QueryError, Select, SkeletonRows, Table, type Column, useToast } from '../../../design-system/components';
import { PageHeader } from '../../../layout/PageHeader';
import { api } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { Department, Site, UserWithSites } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { CapabilitiesDialog } from '.././CapabilitiesDialog';
import { useApiError, useFieldErrors } from '../../../shared/hooks/useApiError';

export function RoleChecks({ value, onChange }: { value: string[]; onChange: (next: string[]) => void }) {
  const { t, i18n } = useTranslation();
  const { profile, can } = useAuth();
  // Administrator-grant-only roles are claimed at sign-up; only the Administrator can assign them.
  // Which roles those are is catalogue data, served with the profile.
  const details = profile?.catalog?.roleDetails ?? [];
  const ROLE_CODES = details.filter((r) => can('users.delete') || !r.adminGrantOnly).map((r) => r.code);
  const roleName = (code: string) => {
    const detail = details.find((r) => r.code === code);
    return t(`roles.${code}`, { defaultValue: detail ? (i18n.language === 'ar' ? detail.nameAr : detail.nameEn) : code });
  };
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-2)' }}>
      {ROLE_CODES.map((code) => (
        <label key={code} style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', fontSize: 'var(--text-sm)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={value.includes(code)}
            onChange={(e) => onChange(e.target.checked ? [...value, code] : value.filter((x) => x !== code))}
          />
          {roleName(code)}
        </label>
      ))}
    </div>
  );
}
