import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_page_dto.dart';

/// Everything else the account may do with this paper: forward,
/// reassign, download, transfer, remind, print, delete the draft.
class DocumentActionsCard extends StatelessWidget {
  const DocumentActionsCard({
    super.key,
    required this.dto,
    required this.t,
    required this.onForward,
    required this.onReassign,
    required this.onDownloadAll,
    required this.onTransfer,
    required this.onRemind,
    required this.onPrintFull,
    required this.onPrintInputs,
    required this.onDeleteDraft,
  });

  final DocumentPageDto dto;
  final Strings t;
  final VoidCallback onForward;
  final VoidCallback onReassign;
  final VoidCallback onDownloadAll;
  final VoidCallback onTransfer;
  final VoidCallback onRemind;
  final VoidCallback onPrintFull;
  final VoidCallback onPrintInputs;
  final VoidCallback onDeleteDraft;

  @override
  Widget build(BuildContext context) {
    final actions = dto.actions;
    final capabilities = dto.capabilities;
    return FlowCard(
      child: Column(
        children: [
          if (actions.forward)
            ActionTile(
              icon: LucideIcons.share2,
              label: t('g.forward'),
              onTap: onForward,
            ),
          if (actions.reassign)
            ActionTile(
              icon: LucideIcons.arrowLeftRight,
              label: t('g.reassign'),
              onTap: onReassign,
            ),
          if (capabilities.canDownloadAll)
            ActionTile(
              icon: LucideIcons.download,
              label: t('g.downloadAll'),
              onTap: onDownloadAll,
            ),
          if (capabilities.transfer)
            ActionTile(
              icon: LucideIcons.handshake,
              label: t('g.transfer'),
              onTap: onTransfer,
            ),
          if (dto.hasPaper && capabilities.reminders)
            ActionTile(
              icon: LucideIcons.bell,
              label: t('g.remind'),
              onTap: onRemind,
            ),
          ActionTile(
            icon: LucideIcons.printer,
            label: t('pdfFormPrintFull'),
            onTap: onPrintFull,
          ),
          ActionTile(
            icon: LucideIcons.printer,
            label: t('pdfFormPrintInputs'),
            onTap: onPrintInputs,
          ),
          if (actions.delete)
            ActionTile(
              icon: LucideIcons.trash2,
              label: t('g.deleteDraft'),
              danger: true,
              onTap: onDeleteDraft,
            ),
        ],
      ),
    );
  }
}
