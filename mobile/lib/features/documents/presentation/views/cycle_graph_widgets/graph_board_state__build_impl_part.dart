part of '../cycle_graph.dart';

extension _GraphBoardStateParts3 on _GraphBoardState {
  Widget _buildImpl(BuildContext context) {
    final layout = _layout;
    final byId = {for (final p in layout.placed) p.node.id: p.at};
    final signature = widget.graph.nodes.map((n) => n.id).join('|');
    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            IconButton(
              tooltip: widget.t('canvas.zoomOut'),
              icon: const Icon(LucideIcons.minus, size: 16),
              onPressed: () => _zoomBy(1 / 1.25),
            ),
            IconButton(
              tooltip: widget.t('canvas.zoomIn'),
              icon: const Icon(LucideIcons.plus, size: 16),
              onPressed: () => _zoomBy(1.25),
            ),
            IconButton(
              tooltip: widget.t('canvas.fit'),
              icon: const Icon(LucideIcons.scan, size: 16),
              onPressed: _fit,
            ),
            if (widget.expandable)
              IconButton(
                tooltip: widget.t('canvas.fullscreen'),
                icon: const Icon(LucideIcons.maximize2, size: 16),
                onPressed: _expand,
              ),
          ],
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
              // Fit when the board first has a size and when the drawn graph itself changes;
              // a live poll moving the highlight never moves the reader's pan or zoom.
              if (_fittedFor != signature) {
                _fittedFor = signature;
                WidgetsBinding.instance.addPostFrameCallback((_) {
                  if (_isMounted) _fit();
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
                  child: SizedBox(
                    width: layout.width,
                    height: layout.height,
                    child: AnimatedBuilder(
                      animation: _pulse,
                      builder: (context, _) => Stack(
                        children: [
                          Positioned.fill(
                            child: CustomPaint(
                              painter: _WirePainter(
                                graph: widget.graph,
                                byId: byId,
                                phase: _pulse.value,
                              ),
                            ),
                          ),
                          for (final edge in widget.graph.edges)
                            if (edge.branch != null &&
                                byId[edge.from] != null &&
                                byId[edge.to] != null)
                              Positioned(
                                left:
                                    _branchLabelAt(
                                      byId[edge.from]!,
                                      byId[edge.to]!,
                                    ).dx -
                                    52,
                                top:
                                    _branchLabelAt(
                                      byId[edge.from]!,
                                      byId[edge.to]!,
                                    ).dy -
                                    11,
                                width: 104,
                                child: Center(
                                  child: _BranchChip(edge: edge, t: widget.t),
                                ),
                              ),
                          for (final placed in layout.placed)
                            Positioned(
                              left: placed.at.dx,
                              top: placed.at.dy,
                              width: _nodeW,
                              height: _nodeH,
                              child: _NodeCard(
                                node: placed.node,
                                label: _labelOf(placed.node, widget.t),
                                subLine: _subLine(placed.node),
                                takenSide: widget
                                    .graph
                                    .takenBranchByNode[placed.node.id],
                                pulse: _pulse.value,
                                t: widget.t,
                              ),
                            ),
                        ],
                      ),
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
