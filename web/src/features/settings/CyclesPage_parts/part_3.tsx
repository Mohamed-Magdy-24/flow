import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button, Card, IconButton, Input, QueryError, Select, SkeletonRows, useToast } from '../../../design-system/components';
import { Plus, Trash2 } from 'lucide-react';
import { PageHeader } from '../../../layout/PageHeader';
import { api } from '../../../shared/api/client';
import { queries } from '../../../shared/api/queries';
import type { Canvas, CanvasNode, CycleCanvas } from '../../../shared/api/types';
import { useAuth } from '../../../shared/auth/AuthContext';
import { useApiError } from '../../../shared/hooks/useApiError';
import { CanvasBoard, type Board } from '.././CanvasBoard';
import { PersonMentionPicker } from '.././PersonMentionPicker';
import { TypeMentionPicker } from '.././TypeMentionPicker';
import '.././CyclesPage.css';

export const spawnsOf = (node: { config: {[key: string]: unknown} }): { typeCode: string; required: boolean }[] => {
  const raw = (node.config.spawns as { typeCode?: string; required?: boolean }[] | undefined) ?? [];
  return raw.map((s) => ({ typeCode: s.typeCode ?? '', required: s.required !== false }));
};
