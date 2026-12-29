import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/document_attachment_dto.dart';

/// One slot the document type asks for, and whether a file fills it.
class AttachmentSlotRow extends StatelessWidget {
  const AttachmentSlotRow({
    super.key,
    required this.slot,
    required this.filled,
    required this.t,
    required this.canUpload,
    required this.onUpload,
  });

  final DocumentAttachmentSlotDto slot;
  final bool filled;
  final Strings t;
  final bool canUpload;
  final void Function(String? slotKey) onUpload;

  @override
  Widget build(BuildContext context) {
    final key = slot.key;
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
                  slot.name(isAr: t.isAr) ?? slot.name(isAr: !t.isAr) ?? '',
                  style: flowText(Tk.tSm, w: FontWeight.w500),
                ),
                Text(
                  '${slot.required ? t('attachments.slotRequired') : t('attachments.slotOptional')} · ${filled ? t('attachments.slotFilled') : t('attachments.slotMissing')}',
                  style: flowText(Tk.tXs, color: Palette.muted),
                ),
              ],
            ),
          ),
          if (canUpload && key != null)
            TextButton(
              onPressed: () => onUpload(key),
              child: Text(t('attachments.uploadToSlot')),
            ),
        ],
      ),
    );
  }
}
