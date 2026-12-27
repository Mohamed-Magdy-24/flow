import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_header_dto.dart';

/// The number is the paper's identity, not its title: small, mono,
/// accent, with its status beside it.
class DocumentNumberRow extends StatelessWidget {
  const DocumentNumberRow({super.key, required this.header, required this.t});

  final DocumentHeaderDto header;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final status = header.status;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Text(
            header.number ?? '',
            style: flowText(
              Tk.t2xs,
              w: FontWeight.w700,
              color: Palette.accent,
              letter: -0.01,
            ),
            textDirection: TextDirection.ltr,
            textAlign: t.isAr ? TextAlign.right : TextAlign.left,
          ),
        ),
        if (status != null) FlowBadge(t(status), tone: statusTone(status)),
      ],
    );
  }
}
