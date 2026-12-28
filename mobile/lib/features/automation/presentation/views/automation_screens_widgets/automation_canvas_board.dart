import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_dto.dart';
import 'package:flow_mobile/features/automation/presentation/dtos/automation_canvas_labels.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_node_card.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_zoom_bar.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens_widgets/automation_canvas_wire_painter.dart';

/// The drawing itself, at the positions the editor saved: wires under
/// side labels under cards, pan and pinch, cards dragged by thumb, and
/// the web toolbar's zoom, fit and full-screen beside it. Canvas
/// coordinates read left to right in both languages, as on the web.
class AutomationCanvasBoard extends StatelessWidget {
  const AutomationCanvasBoard({
    super.key,
    required this.strings,
    required this.dto,
    required this.controller,
    required this.expanded,
    required this.dragging,
    required this.onSelect,
    required this.onMove,
    required this.onDragging,
    required this.onToggleExpanded,
  });

  final Strings strings;
  final AutomationCanvasViewDto dto;
  final TransformationController controller;
  final bool expanded;
  final bool dragging;
  final ValueChanged<String> onSelect;
  final void Function(String id, double dx, double dy) onMove;
  final ValueChanged<bool> onDragging;
  final VoidCallback onToggleExpanded;

  double get _scale => controller.value.getMaxScaleOnAxis();

  void _zoom(double factor, Size viewport) {
    final next = (_scale * factor).clamp(0.25, 1.6);
    final applied = next / _scale;
    final center = Offset(viewport.width / 2, viewport.height / 2);
    final zoom = Matrix4.translationValues(center.dx, center.dy, 0)
      ..multiply(Matrix4.diagonal3Values(applied, applied, 1))
      ..multiply(Matrix4.translationValues(-center.dx, -center.dy, 0))
      ..multiply(controller.value);
    controller.value = zoom;
  }

  void _fit(Size viewport) {
    if (dto.boardWidth == 0 || dto.boardHeight == 0) return;
    final scale = math
        .min(viewport.width / dto.boardWidth, viewport.height / dto.boardHeight)
        .clamp(0.25, 1.6);
    controller.value = Matrix4.diagonal3Values(scale, scale, 1);
  }

  @override
  Widget build(BuildContext context) {
    final height = expanded ? MediaQuery.sizeOf(context).height * 0.72 : 420.0;
    return FlowCard(
      padding: EdgeInsets.zero,
      child: ClipRRect(
        borderRadius: BorderRadius.circular(Tk.rLg),
        child: SizedBox(
          height: height,
          child: LayoutBuilder(
            builder: (context, constraints) {
              final viewport = Size(constraints.maxWidth, height);
              return Stack(
                children: [
                  Positioned.fill(
                    child: AutomationCanvasSurface(
                      dto: dto,
                      controller: controller,
                      dragging: dragging,
                      scale: _scale,
                      onSelect: onSelect,
                      onMove: onMove,
                      onDragging: onDragging,
                    ),
                  ),
                  Positioned(
                    top: Tk.s2,
                    right: Tk.s2,
                    child: AutomationCanvasZoomBar(
                      strings: strings,
                      expanded: expanded,
                      onZoomIn: () => _zoom(1.2, viewport),
                      onZoomOut: () => _zoom(1 / 1.2, viewport),
                      onFit: () => _fit(viewport),
                      onToggleExpanded: onToggleExpanded,
                    ),
                  ),
                ],
              );
            },
          ),
        ),
      ),
    );
  }
}

/// The pannable drawing: wires, side labels, draggable cards.
class AutomationCanvasSurface extends StatelessWidget {
  const AutomationCanvasSurface({
    super.key,
    required this.dto,
    required this.controller,
    required this.dragging,
    required this.scale,
    required this.onSelect,
    required this.onMove,
    required this.onDragging,
  });

  final AutomationCanvasViewDto dto;
  final TransformationController controller;
  final bool dragging;
  final double scale;
  final ValueChanged<String> onSelect;
  final void Function(String id, double dx, double dy) onMove;
  final ValueChanged<bool> onDragging;

  @override
  Widget build(BuildContext context) => Directionality(
    textDirection: TextDirection.ltr,
    child: InteractiveViewer(
      transformationController: controller,
      constrained: false,
      panEnabled: !dragging,
      scaleEnabled: !dragging,
      minScale: 0.25,
      maxScale: 1.6,
      boundaryMargin: const EdgeInsets.all(Tk.s12),
      child: SizedBox(
        width: dto.boardWidth,
        height: dto.boardHeight,
        child: Stack(
          children: [
            Positioned.fill(
              child: CustomPaint(
                painter: AutomationCanvasWirePainter(edges: dto.edges),
              ),
            ),
            for (final edge in dto.edges)
              if (edge.sideLabel case final String label)
                Positioned(
                  left: edge.labelAt.dx - 52,
                  top: edge.labelAt.dy - 11,
                  width: 104,
                  child: Center(
                    child: AutomationCanvasBranchChip(label: label),
                  ),
                ),
            for (final node in dto.nodes)
              Positioned(
                left: node.at.dx,
                top: node.at.dy,
                width: automationNodeWidth,
                height: automationNodeHeight,
                child: GestureDetector(
                  onPanDown: (_) => onDragging(true),
                  onPanUpdate: (details) => onMove(
                    node.id,
                    details.delta.dx / scale,
                    details.delta.dy / scale,
                  ),
                  onPanEnd: (_) => onDragging(false),
                  onPanCancel: () => onDragging(false),
                  child: AutomationCanvasNodeCard(
                    node: node,
                    onTap: () => onSelect(node.id),
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}
