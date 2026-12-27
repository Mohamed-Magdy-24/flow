import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections_widgets/document_attachments_panel.dart';

/// One attached file with its size, who added it, and its download.
class AttachmentFileRow extends StatelessWidget {
  const AttachmentFileRow({
    super.key,
    required this.item,
    required this.t,
    required this.onDownload,
  });

  final DocumentAttachmentDto item;
  final Strings t;
  final void Function(DocumentAttachmentDto attachment) onDownload;

  @override
  Widget build(BuildContext context) {
    final byteSize = item.byteSize;
    final uploadedBy = item.uploadedByName;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s2),
      child: Row(
        children: [
          const Icon(LucideIcons.paperclip, size: 15),
          const SizedBox(width: Tk.s2),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.fileName ?? '',
                  style: flowText(Tk.tSm, w: FontWeight.w500),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                ),
                Text(
                  [
                    if (byteSize != null)
                      DocumentAttachmentsPanel.size(byteSize),
                    if (uploadedBy != null) Strings.iso(uploadedBy),
                  ].join(' · '),
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: t('attachmentsDownload'),
            icon: const Icon(LucideIcons.download, size: 16),
            onPressed: () => onDownload(item),
          ),
        ],
      ),
    );
  }
}
