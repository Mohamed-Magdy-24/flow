part of '../automation_screens.dart';

class _Steps extends StatelessWidget {
  const _Steps({required this.t, required this.detail});
  final Strings t;
  final PayloadDto detail;

  @override
  Widget build(BuildContext context) {
    final version = PayloadDto.fromDynamic(detail.value('version'));
    final steps = ((detail.value('steps') as List<dynamic>?) ?? const [])
        .whereType<Map<String, Object?>>()
        .map((e) => e.cast<String, dynamic>())
        .toList();
    if (steps.isEmpty) {
      return FlowCard(
        child: Text(
          t('automationRunsNoSteps'),
          style: flowText(Tk.tSm, color: Palette.muted),
        ),
      );
    }
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final step in steps) ...[
          _StepCard(t: t, version: version, step: PayloadDto.fromDynamic(step)),
          const SizedBox(height: Tk.s3),
        ],
      ],
    );
  }
}
