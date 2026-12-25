part of '../cycle_graph.dart';

extension _GraphBoardStateParts1 on _GraphBoardState {
  ({
    List<({CycleGraphNodeData node, Offset at})> placed,
    double width,
    double height,
  })
  get _layout {
    final nodes = widget.graph.nodes;
    final minX = nodes.map((n) => n.posX).reduce(math.min);
    final minY = nodes.map((n) => n.posY).reduce(math.min);
    final placed = nodes
        .map(
          (n) =>
              (node: n, at: Offset(n.posX - minX + _pad, n.posY - minY + _pad)),
        )
        .toList();
    final width = placed.map((p) => p.at.dx + _nodeW).reduce(math.max) + _pad;
    final height = placed.map((p) => p.at.dy + _nodeH).reduce(math.max) + _pad;
    return (placed: placed, width: width, height: height);
  }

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
    final t = widget.t;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (context) => Scaffold(
          appBar: FlowTopBar(
            leading: RoundIconButton(
              icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
              tooltip: t('canvas.exitFullscreen'),
              onPressed: () => Navigator.of(context).maybePop(),
            ),
          ),
          body: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: Tk.s3,
              vertical: Tk.s2,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('flow.cycleTitle'),
                  style: flowText(Tk.tLg, w: FontWeight.w600),
                ),
                _GraphBoard(
                  doc: widget.doc,
                  graph: widget.graph,
                  t: t,
                  height: MediaQuery.sizeOf(context).height - 220,
                  expandable: false,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _stateLabel(CycleNodeState state) => switch (state) {
    CycleNodeState.current => widget.t('flow.graphCurrent'),
    CycleNodeState.completed => widget.t('flow.graphCompleted'),
    CycleNodeState.notTaken => widget.t('flow.graphNotTaken'),
    CycleNodeState.returned => widget.t('flow.returned'),
    CycleNodeState.upcoming => widget.t('flow.graphUpcoming'),
  };
}
