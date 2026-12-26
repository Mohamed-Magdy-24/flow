part of '../document_sections.dart';

/// The stages the paper has been through and the one it waits on, with the decision, who took it,
/// when, their comment and their signature. Pending rows say who it is waiting for.
class TimelineSection extends StatelessWidget {
  const TimelineSection({
    super.key,
    required this.doc,
    required this.t,
    required this.signature,
  });
  final Future<List<int>?> Function(int stepNo, int revision) signature;
  final PayloadDto doc;
  final Strings t;

  @override
  Widget build(BuildContext context) => _buildImpl(context);
}
