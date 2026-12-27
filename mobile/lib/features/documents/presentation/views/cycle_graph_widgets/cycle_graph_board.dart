import 'dart:math' as math;

import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/cycle_graph_board_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_board_canvas.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_board_toolbar.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_fullscreen_page.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph_widgets/cycle_graph_geometry.dart';

/// The live canvas: pinch to zoom, drag to pan, expand for the full
/// screen. The node holding the paper pulses; a live poll moving the
/// highlight never moves the reader's pan or zoom.
class CycleGraphBoard extends StatefulWidget {
  const CycleGraphBoard({
    super.key,
    required this.dto,
    required this.t,
    required this.height,
    required this.expandable,
  });

  final CycleGraphBoardDto dto;
  final Strings t;
  final double height;
  final bool expandable;

  @override
  State<CycleGraphBoard> createState() => _CycleGraphBoardState();
}

class _CycleGraphBoardState extends State<CycleGraphBoard>
    with SingleTickerProviderStateMixin {
  final TransformationController _transform = TransformationController();
  late final AnimationController _pulse = AnimationController(
    vsync: this,
    duration: const Duration(milliseconds: 1600),
  )..repeat();
  String? _fittedFor;
  Size _viewport = Size.zero;

  @override
  void dispose() {
    _transform.dispose();
    _pulse.dispose();
    super.dispose();
  }

  CycleBoardLayout get _layout => CycleBoardLayout.of([
    for (final entry in widget.dto.nodes)
      Offset(entry.node.posX, entry.node.posY),
  ]);

  void _fit() {
    if (_viewport == Size.zero) return;
    final layout = _layout;
    final zoom = math.max(
      0.2,
      math.min(
        1.0,
        math.min(
          _viewport.width / layout.width,
          _viewport.height / layout.height,
        ),
      ),
    );
    final tx = (_viewport.width - layout.width * zoom) / 2;
    final ty = (_viewport.height - layout.height * zoom) / 2;
    _transform.value = Matrix4.diagonal3Values(zoom, zoom, 1)
      ..setTranslationRaw(tx, ty, 0);
  }

  void _zoomBy(double factor) {
    if (_viewport == Size.zero) return;
    final current = _transform.value.getMaxScaleOnAxis();
    final zoom = (current * factor).clamp(0.2, 2.5);
    final scale = zoom / current;
    final cx = _viewport.width / 2;
    final cy = _viewport.height / 2;
    final m = _transform.value;
    final tx = cx - (cx - m.getTranslation().x) * scale;
    final ty = cy - (cy - m.getTranslation().y) * scale;
    _transform.value = Matrix4.diagonal3Values(zoom, zoom, 1)
      ..setTranslationRaw(tx, ty, 0);
  }

  Future<void> _expand() async {
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (context) =>
            CycleGraphFullscreenPage(dto: widget.dto, t: widget.t),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final layout = _layout;
    return Column(
      children: [
        CycleBoardToolbar(
          t: widget.t,
          expandable: widget.expandable,
          onZoomOut: () => _zoomBy(1 / 1.25),
          onZoomIn: () => _zoomBy(1.25),
          onFit: _fit,
          onExpand: _expand,
        ),
        Container(
          height: widget.height,
          decoration: BoxDecoration(
            color: Palette.bg,
            border: Border.all(color: Palette.ruleSoft),
            borderRadius: BorderRadius.circular(Tk.rMd),
          ),
          clipBehavior: Clip.antiAlias,
          child: LayoutBuilder(
            builder: (context, box) {
              _viewport = Size(
                box.maxWidth,
                box.maxHeight.isFinite ? box.maxHeight : widget.height,
              );
              // Fit when the board first has a size and when the drawn
              // graph itself changes; a live poll moving the highlight
              // never moves the reader's pan or zoom.
              if (_fittedFor != widget.dto.signature) {
                _fittedFor = widget.dto.signature;
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (mounted) _fit();
                });
              }
              return Directionality(
                textDirection: TextDirection.ltr,
                child: InteractiveViewer(
                  transformationController: _transform,
                  constrained: false,
                  boundaryMargin: const EdgeInsets.all(400),
                  minScale: 0.2,
                  maxScale: 2.5,
                  child: AnimatedBuilder(
                    animation: _pulse,
                    builder: (context, _) => CycleBoardCanvas(
                      dto: widget.dto,
                      layout: layout,
                      pulse: _pulse.value,
                      t: widget.t,
                    ),
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }
}
