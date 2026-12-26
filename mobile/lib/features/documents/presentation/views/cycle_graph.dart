import '../../../../core/domain/document_status.dart';

import 'dart:math' as math;

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';

/// The cycle canvas itself, live on the phone: the nodes and wires exactly as drawn in
/// the editor — true and false sides included — with this paper's place on them. The node
/// holding the paper pulses, the walked path is lit, the branch not taken is dimmed, and
/// what is ahead is an outline. The document cubit re-reads the paper every few seconds
/// while it walks, so the highlight moves on its own when a stage is decided. Pinch to
/// zoom, drag to pan, expand for the full screen.
///
/// The server sends the graph with states decided (cycleGraph on the detail); the mapping
/// below is the same one the server runs, kept for a payload that predates it, where the
/// graph is synthesised from the ordered stages instead. Keep it in step with
/// backend/src/domain/cycle-graph-state.ts.

part 'cycle_graph_widgets/cycle_graph_helpers.dart';
part 'cycle_graph_widgets/cycle_graph_node_data.dart';
part 'cycle_graph_widgets/cycle_graph_edge_data.dart';
part 'cycle_graph_widgets/cycle_graph_data.dart';
part 'cycle_graph_widgets/cycle_decision_data.dart';
part 'cycle_graph_widgets/cycle_graph_states.dart';
part 'cycle_graph_widgets/cycle_graph_helpers_2.dart';
part 'cycle_graph_widgets/cycle_graph_helpers_3.dart';
part 'cycle_graph_widgets/cycle_graph_helpers_4.dart';
part 'cycle_graph_widgets/cycle_graph_helpers_5.dart';
part 'cycle_graph_widgets/cycle_graph_section.dart';
part 'cycle_graph_widgets/cycle_graph_helpers_6.dart';
part 'cycle_graph_widgets/legend_swatch.dart';
part 'cycle_graph_widgets/graph_board.dart';
part 'cycle_graph_widgets/graph_board_state.dart';
part 'cycle_graph_widgets/graph_board_state__layout_part.dart';
part 'cycle_graph_widgets/graph_board_state__sub_line_part.dart';
part 'cycle_graph_widgets/graph_board_state__build_impl_part.dart';
part 'cycle_graph_widgets/cycle_graph_helpers_7.dart';
part 'cycle_graph_widgets/cycle_graph_helpers_8.dart';
part 'cycle_graph_widgets/branch_chip.dart';
part 'cycle_graph_widgets/node_card.dart';
part 'cycle_graph_widgets/node_card__build_impl_part.dart';
part 'cycle_graph_widgets/chip.dart';
part 'cycle_graph_widgets/wire_painter.dart';
part 'cycle_graph_widgets/wire_painter__path_part.dart';
part 'cycle_graph_widgets/wire_painter__paint_impl_part.dart';
