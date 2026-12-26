import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Input, PasswordInput, useToast } from '../../../design-system/components';
import { ApiError, api } from '../../../shared/api/client';
import { useApiError } from '../../../shared/hooks/useApiError';
import { DateText } from '../../../shared/DateText';

export function QrCode({ modules, label }: { modules: string[]; label: string }) {
  const quiet = 2;
  const size = modules.length + quiet * 2;
  return (
    <svg viewBox={`0 0 ${size} ${size}`} width={192} height={192} role="img" aria-label={label} style={{ direction: 'ltr' }}>
      <rect width={size} height={size} fill="#ffffff" />
      {modules.map((row, y) =>
        [...row].map((cell, x) =>
          cell === '1' ? <rect key={`${x}-${y}`} x={x + quiet} y={y + quiet} width={1} height={1} fill="#000000" /> : null,
        ),
      )}
    </svg>
  );
}
