import { useTranslation } from 'react-i18next';
import { type Props } from './boardTypes';
import { MIN_ZOOM, MAX_ZOOM } from './boardGeometry';
import { useCanvasBoardController } from './useCanvasBoardController';
import { CanvasBoardToolbar } from './CanvasBoardToolbar';
import { CanvasBoardSimulation } from './CanvasBoardSimulation';
import { CanvasBoardEdges } from './CanvasBoardEdges';
import { CanvasBoardNode } from './CanvasBoardNode';
import { CanvasBoardInspector } from './CanvasBoardInspector';
import { CanvasBoardWirePanel } from './CanvasBoardWirePanel';
import { CanvasBoardValidation } from './CanvasBoardValidation';

interface CanvasBoardViewProps {
  props: Props;
  controller: ReturnType<typeof useCanvasBoardController>;
}

export function CanvasBoardView({ props, controller }: CanvasBoardViewProps) {
  const { t } = useTranslation();
  const { board, kinds, inspector, kindLabel, labelOf, ownerLabel, nodeNote, readOnly } = props;
  const {
    selectedEdge, setSelectedEdge, simOpen, setSimOpen, simInputs, setSimInputs, simResult, setSimResult,
    nodeActions, sides, dimensions, chrome, links, simFields, simNodes, simEdges, simOrder, rejoins,
    undo, redo, canUndo, canRedo,
  } = controller;
  return (
    <div className="cboard" ref={chrome.root}>
      <CanvasBoardToolbar
        readOnly={readOnly} kinds={kinds} kindLabel={kindLabel} addNode={nodeActions.addNode}
        simOpen={simOpen} setSimOpen={setSimOpen} zoom={chrome.zoom} setZoom={chrome.setZoom}
        fit={chrome.fit} tidy={nodeActions.tidy} fullscreen={chrome.fullscreen}
        toggleFullscreen={chrome.toggleFullscreen} pending={links.pending} sideLabel={sides.sideLabel}
        disarm={links.disarm} minZoom={MIN_ZOOM} maxZoom={MAX_ZOOM}
        undo={undo} redo={redo} canUndo={canUndo} canRedo={canRedo}
      />
      <CanvasBoardValidation board={board} labelOf={labelOf} />
      <CanvasBoardSimulation
        board={board} open={simOpen} fields={simFields} inputs={simInputs}
        setInputs={setSimInputs} result={simResult} setResult={setSimResult}
        at={links.at} labelOf={labelOf} sideLabel={sides.sideLabel}
      />
      <div className="cboard__split">
        <div className="cboard__viewport" ref={chrome.viewport}>
          <div className="cboard__frame" style={{ width: dimensions.width * chrome.zoom, height: dimensions.height * chrome.zoom }}>
            <div
              className={`cboard__surface${links.pendingFrom ? ' cboard__surface--linking' : ''}`}
              ref={links.surface}
              style={{ width: dimensions.width, height: dimensions.height, transform: `scale(${chrome.zoom})` }}
              onPointerDown={links.handleSurfacePointerDown}
              onPointerMove={links.handleSurfacePointerMove}
            >
              <CanvasBoardEdges
                board={board} width={dimensions.width} height={dimensions.height} at={links.at}
                pending={links.pending} wireAt={links.wireAt} selectedEdge={selectedEdge}
                setSelectedEdge={(index) => setSelectedEdge(index)} simEdges={simEdges}
                portY={sides.portY} sideLabel={sides.sideLabel}
                branchLabel={(edge, side) => sides.branchLabel(board, edge, side)} rejoins={rejoins}
              />
              {board.nodes.map((node) => (
                <CanvasBoardNode
                  key={node.id} node={node} board={board} readOnly={readOnly}
                  selectedId={nodeActions.selectedId} setSelectedId={nodeActions.setSelectedId}
                  setSelectedEdge={setSelectedEdge} pendingFrom={links.pendingFrom} pending={links.pending}
                  simNodes={simNodes} simOrder={simOrder} zoom={chrome.zoom} drag={nodeActions.drag}
                  update={nodeActions.update} removeNode={nodeActions.removeNode} connect={links.connect}
                  arm={links.arm} sidesOf={sides.sidesOf} portY={sides.portY} sideLabel={sides.sideLabel}
                  ownerLabel={ownerLabel} labelOf={labelOf} nodeNote={nodeNote}
                />
              ))}
              {board.nodes.length === 0 && <p className="cboard__empty">{t('canvas.empty')}</p>}
            </div>
          </div>
        </div>
        {!nodeActions.selected && selectedEdge !== null && !readOnly && (
          <CanvasBoardWirePanel
            kinds={kinds} kindLabel={kindLabel} defaultKind={kinds[0] ?? 'approval'}
            onInsert={(kind) => nodeActions.insertOnEdge(selectedEdge, kind, `canvas.kind.${kind}`)}
            onRemove={() => nodeActions.removeEdge(selectedEdge)}
          />
        )}
        {nodeActions.selected && (
          <CanvasBoardInspector
            selected={nodeActions.selected} readOnly={readOnly} kindLabel={kindLabel}
            labelOf={labelOf} inspector={inspector} update={nodeActions.update}
            removeNode={nodeActions.removeNode} selectedEdge={selectedEdge} removeEdge={nodeActions.removeEdge}
          />
        )}
      </div>
    </div>
  );
}
