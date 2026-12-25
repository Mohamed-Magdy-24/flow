part of '../cycle_graph.dart';

extension _NodeCardParts1 on _NodeCard {
  Widget _buildImpl(BuildContext context) {
    final state = node.state;
    final icon = switch (state) {
      CycleNodeState.completed => LucideIcons.check,
      CycleNodeState.returned => LucideIcons.undo2,
      _ => switch (node.kind) {
        'trigger' => LucideIcons.play,
        'action' => LucideIcons.zap,
        'approval' => LucideIcons.userCheck,
        _ => LucideIcons.circle,
      },
    };
    // The breathing ring: full animation always, the paper is alive on this graph.
    final breathe = 0.5 + 0.5 * math.sin(pulse * 2 * math.pi);
    return Semantics(
      label: '$label — $subLine',
      child: Opacity(
        opacity: state == CycleNodeState.notTaken ? 0.48 : 1,
        child: Container(
          padding: const EdgeInsets.symmetric(
            horizontal: Tk.s3,
            vertical: Tk.s2,
          ),
          decoration: BoxDecoration(
            color: switch (state) {
              CycleNodeState.completed => Palette.surfaceMuted,
              CycleNodeState.current => Palette.accentSoft,
              CycleNodeState.returned => Palette.warningBg,
              CycleNodeState.notTaken => Palette.surface,
              CycleNodeState.upcoming => Palette.surfaceRaised,
            },
            border: Border.all(
              color: switch (state) {
                CycleNodeState.current => Palette.accent,
                CycleNodeState.returned => Palette.warning,
                CycleNodeState.completed => Palette.borderStrong,
                _ => Palette.borderStrong,
              },
              width: state == CycleNodeState.current ? 2 : 1,
            ),
            borderRadius: BorderRadius.circular(Tk.rMd),
            boxShadow: state == CycleNodeState.current
                ? [
                    BoxShadow(
                      color: Palette.accentLine.withValues(
                        alpha: 0.25 + 0.45 * breathe,
                      ),
                      blurRadius: 6 + 10 * breathe,
                      spreadRadius: 1 + 3 * breathe,
                    ),
                  ]
                : null,
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 30,
                height: 30,
                decoration: BoxDecoration(
                  color: switch (state) {
                    CycleNodeState.current => Palette.accent,
                    CycleNodeState.completed => Palette.successBg,
                    CycleNodeState.returned => Palette.warningBg,
                    _ => Palette.surfaceMuted,
                  },
                  borderRadius: BorderRadius.circular(Tk.rSm),
                ),
                child: Icon(
                  icon,
                  size: 16,
                  color: switch (state) {
                    CycleNodeState.current => Palette.accentInk,
                    CycleNodeState.completed => Palette.success,
                    CycleNodeState.returned => Palette.warning,
                    _ => Palette.muted,
                  },
                ),
              ),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      label,
                      style: flowText(
                        Tk.tSm,
                        w: FontWeight.w600,
                        color: state == CycleNodeState.current
                            ? Palette.accentStrong
                            : Palette.text,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    Text(
                      subLine,
                      style: flowText(Tk.t2xs, color: Palette.muted),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    if (node.hasCondition || node.requiresSignature)
                      Padding(
                        padding: const EdgeInsets.only(top: 2),
                        child: Wrap(
                          spacing: Tk.s1,
                          children: [
                            if (node.hasCondition)
                              _Chip(
                                icon: LucideIcons.gitBranch,
                                label: takenSide == null
                                    ? t('canvas.condition')
                                    : t('canvas.branch.$takenSide'),
                              ),
                            if (node.requiresSignature)
                              _Chip(label: t('flow.needsSignature')),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
              if (state == CycleNodeState.current)
                Container(
                  width: 9,
                  height: 9,
                  decoration: BoxDecoration(
                    color: Palette.accent.withValues(
                      alpha: 0.55 + 0.45 * breathe,
                    ),
                    shape: BoxShape.circle,
                    border: Border.all(
                      color: Palette.surfaceRaised,
                      width: 1.5,
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
