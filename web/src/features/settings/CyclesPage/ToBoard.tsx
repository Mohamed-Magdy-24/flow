import type { Canvas } from '../../../shared/api/types';
import { type Board } from '.././CanvasBoard';
import '.././CyclesPage.css';

export const toBoard = (canvas: Canvas): Board => ({ nodes: canvas.nodes, edges: canvas.edges });
