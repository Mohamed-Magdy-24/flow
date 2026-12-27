import '.././DocTypeEditorPage.css';
import { LIFECYCLE_CODES } from './LifecycleCodes';
import { stageCode } from './StageCode';

export const statusCodesFor = (stages: number) => ['DRAFT', ...Array.from({ length: stages }, (_, i) => stageCode(i + 1)), ...LIFECYCLE_CODES];
