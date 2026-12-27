import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/attachment_file_row.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/attachment_slot_row.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_panel_card.dart';

/// The paper's files: what is attached, who added it and when, a
/// download for each, and an upload when the account may add one.
/// The same panel and the same refusals as the web.
class DocumentAttachmentsPanel extends StatelessWidget {
  const DocumentAttachmentsPanel({
    super.key,
    required this.items,
    this.slots = const [],
    required this.t,
    required this.onDownload,
    required this.onUpload,
    required this.canUpload,
  });

  final List<DocumentAttachmentDto> items;
  final List<DocumentAttachmentSlotDto> slots;
  final Strings t;
  final void Function(DocumentAttachmentDto attachment) onDownload;
  final void Function(String? slotKey) onUpload;
  final bool canUpload;

  static String size(int bytes) {
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  @override
  Widget build(BuildContext context) => DocumentPanelCard(
    t('detailTabsAttachments'),
    LucideIcons.paperclip,
    [
      for (final slot in slots)
        AttachmentSlotRow(
          slot: slot,
          filled:
              slot.key != null && items.any((item) => item.slotKey == slot.key),
          t: t,
          canUpload: canUpload,
          onUpload: onUpload,
        ),
      if (items.isEmpty)
        Text(
          t('attachmentsEmpty'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
      for (final item in items)
        AttachmentFileRow(item: item, t: t, onDownload: onDownload),
      if (canUpload)
        Align(
          alignment: AlignmentDirectional.centerStart,
          child: TextButton.icon(
            onPressed: () => onUpload(null),
            icon: const Icon(LucideIcons.upload, size: 16),
            label: Text(t('attachmentsUpload')),
          ),
        ),
    ],
  );
}
