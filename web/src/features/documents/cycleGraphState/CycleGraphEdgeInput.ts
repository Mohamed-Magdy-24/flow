
import { CycleBranch } from './CycleBranch';
export interface CycleGraphEdgeInput {
  from: string;
  to: string;
  branch: CycleBranch | null;
}
