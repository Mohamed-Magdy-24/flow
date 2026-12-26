import '.././CanvasBoard.css';
import { Props } from './part_22';
import { useCanvasBoardController } from './part_31';
import { CanvasBoardView } from './part_32';

export function CanvasBoard(props: Props) {
  const controller = useCanvasBoardController(props);
  return <CanvasBoardView props={props} controller={controller} />;
}
