import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/doc_type_editor_draft.dart';

/// Opens this type's cycle board, read on the phone.
class CycleBoardLinkCard extends StatelessWidget {
  const CycleBoardLinkCard({
    super.key,
    required this.strings,
    required this.draft,
  });

  final Strings strings;
  final DocTypeEditorDraft draft;

  @override
  Widget build(BuildContext context) => FlowCard(
    child: ActionTile(
      icon: LucideIcons.workflow,
      label: strings('canvas.cycles'),
      onTap: () => context.pushNamed(
        FlowRoute.cycleBoard.name,
        extra: CycleBoardArgs(
          typeCode: draft.code.text,
          title:
              '${draft.code.text} · ${strings.isAr ? draft.nameAr.text : draft.nameEn.text}',
        ),
      ),
    ),
  );
}
