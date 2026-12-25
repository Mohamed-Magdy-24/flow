part of '../access_request_screens.dart';

class _StatusBadge extends StatelessWidget {
  const _StatusBadge({required this.t, required this.status});
  final Strings t;
  final String status;
  @override
  Widget build(BuildContext context) {
    final (label, tone) = switch (status) {
      'approved' => (t('req.approved'), Tone.success),
      'rejected' => (t('req.rejected'), Tone.danger),
      'cancelled' => (t('req.withdrawn'), Tone.neutral),
      _ => (t('req.pending'), Tone.warning),
    };
    return FlowBadge(label, tone: tone);
  }
}
