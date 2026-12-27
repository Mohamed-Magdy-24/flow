import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/theme/theme.dart';

/// The picture one stage's approver gave, with their name under it.
///
/// The load future is taken once, when the widget appears or its
/// stage/revision changes — never created in [build], so a rebuild
/// (the live refresh rebuilds the timeline every few seconds) does
/// not re-download the picture. The name stays visible while the
/// picture loads and when it cannot be shown at all.
class TimelineSignatureImage extends StatefulWidget {
  const TimelineSignatureImage({
    super.key,
    required this.stepNo,
    required this.revision,
    required this.load,
    this.signerName,
  });

  final int stepNo;
  final int revision;
  final Future<List<int>?> Function(int stepNo, int revision) load;

  /// Shown under the picture, and alone when there is no picture.
  final String? signerName;

  @override
  State<TimelineSignatureImage> createState() => _TimelineSignatureImageState();
}

class _TimelineSignatureImageState extends State<TimelineSignatureImage> {
  late Future<List<int>?> _bytes;

  @override
  void initState() {
    super.initState();
    _bytes = widget.load(widget.stepNo, widget.revision);
  }

  @override
  void didUpdateWidget(TimelineSignatureImage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.stepNo != widget.stepNo ||
        oldWidget.revision != widget.revision) {
      _bytes = widget.load(widget.stepNo, widget.revision);
    }
  }

  @override
  Widget build(BuildContext context) {
    final name = widget.signerName;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        FutureBuilder<List<int>?>(
          future: _bytes,
          builder: (context, snapshot) {
            final bytes = snapshot.data;
            if (snapshot.hasError || bytes == null || bytes.isEmpty) {
              return const SizedBox.shrink();
            }
            return ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 64),
              child: Image.memory(
                Uint8List.fromList(bytes),
                fit: BoxFit.contain,
                errorBuilder: (context, error, stackTrace) =>
                    const SizedBox.shrink(),
              ),
            );
          },
        ),
        if (name != null && name.isNotEmpty)
          Text(name, style: flowText(Tk.tXs, color: Palette.muted)),
      ],
    );
  }
}
