part of '../automation_screens.dart';

class _Steps extends StatelessWidget {
  const _Steps({required this.t, required this.detail});
  final Strings t;
  final JsonMap detail;

  @override
  Widget build(BuildContext context) {
    final version = detail['version'] as JsonMap?;
    final steps = ((detail['steps'] as List<dynamic>?) ?? const [])
        .whereType<Map>()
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
          _StepCard(t: t, version: version, step: step),
          const SizedBox(height: Tk.s3),
        ],
      ],
    );
  }
}
