part of '../document_sections.dart';

/// The paper's files: what is attached, who added it and when, a download for each, and an upload
/// when the account may add one. The same panel and the same refusals as the web.
class AttachmentsSection extends StatelessWidget {
  const AttachmentsSection({
    super.key,
    required this.items,
    this.slots = const [],
    required this.t,
    required this.onDownload,
    required this.onUpload,
    required this.canUpload,
  });
  final List<dynamic> items;
  final List<dynamic> slots;
  final Strings t;
  final void Function(PayloadDto attachment) onDownload;
  final void Function(String? slotKey) onUpload;
  final bool canUpload;

  static String size(int bytes) {
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  @override
  Widget build(
    BuildContext context,
  ) => _Section(t('detailTabsAttachments'), LucideIcons.paperclip, [
    for (final rawSlot in slots)
      if (rawSlot is Map)
        Builder(
          builder: (context) {
            final slot = PayloadDto.fromDynamic(rawSlot);
            final filled = items.any(
              (a) => a is Map && a.value('slotKey') == slot.value('key'),
            );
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
                          '${t.isAr ? slot.value('nameAr') : slot.value('nameEn')}',
                          style: flowText(Tk.tSm, w: FontWeight.w500),
                        ),
                        Text(
                          '${slot.boolean('required') == true ? t('attachments.slotRequired') : t('attachments.slotOptional')} · ${filled ? t('attachments.slotFilled') : t('attachments.slotMissing')}',
                          style: flowText(Tk.tXs, color: Palette.muted),
                        ),
                      ],
                    ),
                  ),
                  if (canUpload)
                    TextButton(
                      onPressed: () => onUpload('${slot.value('key')}'),
                      child: Text(t('attachments.uploadToSlot')),
                    ),
                ],
              ),
            );
          },
        ),
    if (items.isEmpty)
      Text(
        t('attachmentsEmpty'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
    for (final raw in items)
      Builder(
        builder: (context) {
          if (raw is! Map) return const SizedBox.shrink();
          final a = PayloadDto.fromDynamic(raw);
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
                        '${a.value('fileName')}',
                        style: flowText(Tk.tSm, w: FontWeight.w500),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                      Text(
                        [
                          if (a.value('byteSize') case final num bytes)
                            size(bytes.toInt()),
                          if (a.value('uploadedByName') case final String name)
                            Strings.iso(name),
                        ].join(' · '),
                        style: flowText(Tk.tXs, color: Palette.muted),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  tooltip: t('attachmentsDownload'),
                  icon: const Icon(LucideIcons.download, size: 16),
                  onPressed: () => onDownload(a),
                ),
              ],
            ),
          );
        },
      ),
    if (canUpload)
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: TextButton.icon(
          onPressed: () => onUpload(null),
          icon: const Icon(LucideIcons.upload, size: 16),
          label: Text(t('attachmentsUpload')),
        ),
      ),
  ]);
}
