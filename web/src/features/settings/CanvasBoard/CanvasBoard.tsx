import '.././CanvasBoard.css';
import { Props } from './boardTypes';
import { useCanvasBoardController } from './useCanvasBoardController';
import { CanvasBoardView } from './CanvasBoardView';

export function CanvasBoard(props: Props) {
  const controller = useCanvasBoardController(props);
  return <CanvasBoardView props={props} controller={controller} />;
}
