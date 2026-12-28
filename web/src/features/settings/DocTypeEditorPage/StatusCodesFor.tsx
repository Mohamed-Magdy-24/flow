import '.././DocTypeEditorPage.css';
import { LIFECYCLE_CODES } from './LifecycleCodes';
import { stageCode } from './StageCode';
import { DocumentStatus } from '../../../shared/api/types';

export const statusCodesFor = (stages: number) => [DocumentStatus.Draft, ...Array.from({ length: stages }, (_, i) => stageCode(i + 1)), ...LIFECYCLE_CODES];
