import { useTranslation } from 'react-i18next';
import { Play } from 'lucide-react';
import { Button } from '../../../design-system/components';
import { simulate, type SimResult } from '.././canvasSimulation';
import type { Board } from './part_2';
import type { BoardNode } from './part_0';

interface CanvasBoardSimulationProps {
  board: Board;
  open: boolean;
  fields: string[];
  inputs: {[key: string]: string};
  setInputs: (value: {[key: string]: string} | ((current: {[key: string]: string}) => {[key: string]: string})) => void;
  result: SimResult | null;
  setResult: (value: SimResult | null) => void;
  at: (id: string) => BoardNode | undefined;
  labelOf?: (node: BoardNode) => string;
  sideLabel: (side: string) => string;
}

export function CanvasBoardSimulation({
  board, open, fields, inputs, setInputs, result, setResult, at, labelOf, sideLabel,
}: CanvasBoardSimulationProps) {
  const { t } = useTranslation();
  if (!open) return null;
  return (
    <div className="cboard__sim" role="region" aria-label={t('canvas.testRun')}>
      <p className="cboard__simHint">{t('canvas.testRunHint')}</p>
      {fields.length > 0 && (
        <div className="cboard__simFields">
          {fields.map((field) => (
            <label key={field} className="cboard__simField">
              <span>{t(`canvas.field.${field.replace(/^paper\.field\./, '').replace(/^paper\./, '')}`, { defaultValue: field })}</span>
              <input className="field__control" value={inputs[field] ?? ''} placeholder={field} onChange={(event) => setInputs((current) => ({ ...current, [field]: event.target.value }))} />
            </label>
          ))}
        </div>
      )}
      <div className="cboard__simActions">
        <Button variant="primary" size="sm" disabled={board.nodes.length === 0} onClick={() => setResult(simulate(board, inputs))}>
          <Play size={14} />{t('canvas.testRunGo')}
        </Button>
        {result && <Button variant="ghost" size="sm" onClick={() => setResult(null)}>{t('canvas.testRunClear')}</Button>}
      </div>
      {result && (
        <div className="cboard__simResult" aria-live="polite">
          <ol className="cboard__simPath">
            {result.steps.map((step, index) => {
              const node = at(step.nodeId);
              return (
                <li key={`${step.nodeId}-${index}`} className="cboard__simStep">
                  <span className="cboard__simStepName">{node ? (labelOf ? labelOf(node) : node.label) : step.nodeId}</span>
                  {step.side && <span className="cboard__simSide">{sideLabel(step.side)}</span>}
                </li>
              );
            })}
          </ol>
          <p className="cboard__simStop">
            {result.stop === 'missing-side' && result.missingSide
              ? t('canvas.testRunStop.missing-side', { side: sideLabel(result.missingSide) })
              : t(`canvas.testRunStop.${result.stop}`)}
          </p>
        </div>
      )}
    </div>
  );
}
