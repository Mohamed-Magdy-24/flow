import '../../CyclesPage.css';
import '.././automation.css';

export interface Issue {
  code: string;
  nodeId?: string;
  detail?: string;
  /** A warning is shown on the card and on the board, and does not stop a save. */
  severity?: 'warning';
}
