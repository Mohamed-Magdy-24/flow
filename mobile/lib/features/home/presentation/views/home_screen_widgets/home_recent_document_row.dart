import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:material_ui/material_ui.dart';

/// One recent document; lines the payload did not supply are omitted.
class HomeRecentDocumentRow extends StatelessWidget {
  const HomeRecentDocumentRow({
    super.key,
    required this.document,
    required this.onTap,
  });

  final HomeRecentDocumentDto document;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final summary = document.summary;
    final secondaryLabel = document.secondaryLabel;
    final statusCode = document.statusCode;
    final statusLabel = document.statusLabel;
    return Semantics(
      button: true,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: Tk.s2),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (summary != null)
                      Text(
                        summary,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: flowText(Tk.tSm, w: FontWeight.w600),
                      ),
                    if (secondaryLabel != null)
                      Text(
                        secondaryLabel,
                        textDirection: TextDirection.ltr,
                        style: flowText(Tk.tXs, color: Palette.muted),
                      ),
                  ],
                ),
              ),
              const SizedBox(width: Tk.s2),
              if (statusCode != null && statusLabel != null)
                FlowBadge(statusLabel, tone: statusTone(statusCode)),
            ],
          ),
        ),
      ),
    );
  }
}
