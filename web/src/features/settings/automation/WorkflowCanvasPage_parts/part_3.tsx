import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Input, QueryError, Select, SkeletonRows, Textarea, useToast } from '../../../../design-system/components';
import { PageHeader } from '../../../../layout/PageHeader';
import { api, ApiError } from '../../../../shared/api/client';
import { queries } from '../../../../shared/api/queries';
import type { AutomationDefinition, AutomationDefinitionEdge, AutomationDefinitionNode, DocumentType } from '../../../../shared/api/types';
import { useAuth } from '../../../../shared/auth/AuthContext';
import { useApiError } from '../../../../shared/hooks/useApiError';
import { CanvasBoard, type Board, type BoardNode } from '../../CanvasBoard';
import { PersonMentionPicker } from '../../PersonMentionPicker';
import '../../CyclesPage.css';
import { AutomationTabs } from '.././AutomationTabs';
import '.././automation.css';

export const PAPER_COLUMNS = ['paper.number', 'paper.amount', 'paper.currency', 'paper.status', 'paper.step', 'paper.typeCode', 'paper.summary'];
