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

export const resolverFor = (role: string): string =>
  role === 'dept_manager' ? 'creator_department_manager' : role === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role';
