import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/home/presentation/dtos/home_view_dto.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen_widgets/home_recent_document_row.dart';
import 'package:material_ui/material_ui.dart';

/// Your recent documents, with loading and empty states.
class HomeRecentCard extends StatelessWidget {
  const HomeRecentCard({
    super.key,
    required this.dto,
    required this.strings,
    required this.onOpenDoc,
    required this.onGo,
  });

  final HomeViewDto dto;
  final Strings strings;
  final void Function(String id) onOpenDoc;
  final void Function(String target) onGo;

  @override
  Widget build(BuildContext context) => PageIn(
    child: FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  strings('home.recent'),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              Semantics(
                button: true,
                child: GestureDetector(
                  onTap: () => onGo('mine'),
                  child: Text(
                    strings('home.viewAll'),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: Tk.s3),
          if (dto.recentLoading) FlowLoadingView(size: 64),
          if (dto.recentEmpty)
            Text(
              strings('home.recentEmpty'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          for (final document in dto.recent)
            HomeRecentDocumentRow(
              document: document,
              onTap: () => onOpenDoc(document.id),
            ),
        ],
      ),
    ),
  );
}
