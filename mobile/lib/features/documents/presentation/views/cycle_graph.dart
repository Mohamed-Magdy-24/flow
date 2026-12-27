/// The cycle canvas itself, live on the phone: the nodes and wires
/// exactly as drawn in the editor — true and false sides included —
/// with this paper's place on them. The node holding the paper
/// pulses, the walked path is lit, the branch not taken is dimmed,
/// and what is ahead is an outline. The document cubit re-reads the
/// paper every few seconds while it walks, so the highlight moves on
/// its own when a stage is decided. Pinch to zoom, drag to pan,
/// expand for the full screen.
///
/// The server sends the graph with states decided (cycleGraph on the
/// detail); the mapping in the state resolver is the same one the
/// server runs, kept for a payload that predates it, where the graph
/// is synthesised from the ordered stages instead. Keep it in step
/// with backend/src/domain/cycle-graph-state.ts.
library;

export 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_board_dto.dart';
export 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_dto.dart';
export 'package:flow_mobile/features/documents/presentation/dtos/paper_progress_dto.dart';
export 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_factory.dart';
export 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_panel.dart';
export 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_state_resolver.dart';
export 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/paper_progress_blocker.dart';
