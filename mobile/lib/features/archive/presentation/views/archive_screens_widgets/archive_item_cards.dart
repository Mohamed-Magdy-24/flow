import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// One label/value row of the record details.
class ArchiveDetailRow extends StatelessWidget {
  const ArchiveDetailRow({super.key, required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: LayoutBuilder(
      builder: (context, box) => Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: (box.maxWidth * 0.38).clamp(72.0, 150.0),
            child: Text(label, style: flowText(Tk.tXs, color: Palette.muted)),
          ),
          const SizedBox(width: Tk.s2),
          Expanded(child: Text(value, style: flowText(Tk.tSm))),
        ],
      ),
    ),
  );
}

/// The record's own details.
class ArchiveItemDetailsCard extends StatelessWidget {
  const ArchiveItemDetailsCard({
    super.key,
    required this.strings,
    required this.item,
  });

  final Strings strings;
  final ArchiveItemDto item;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ArchiveDetailRow(label: t('type'), value: item.typeCode),
          ArchiveDetailRow(label: t('archive.date'), value: item.docDate),
          ArchiveDetailRow(label: t('factory'), value: item.siteCode),
          if (item.referenceNo != null)
            ArchiveDetailRow(
              label: t('archive.reference'),
              value: item.referenceNo!,
            ),
          if (item.notes != null)
            ArchiveDetailRow(label: t('archive.notes'), value: item.notes!),
        ],
      ),
    );
  }
}

/// The record's files, with upload and download where allowed.
class ArchiveFilesCard extends StatelessWidget {
  const ArchiveFilesCard({
    super.key,
    required this.strings,
    required this.files,
    required this.canUpload,
    required this.onUpload,
    required this.onDownload,
  });

  final Strings strings;
  final List<ArchiveFileDto> files;
  final bool canUpload;
  final VoidCallback onUpload;
  final void Function(ArchiveFileDto file) onDownload;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  t('archive.files'),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              if (canUpload)
                TextButton(
                  onPressed: onUpload,
                  child: Text(t('archive.uploadMore')),
                ),
            ],
          ),
          const SizedBox(height: Tk.s2),
          if (files.isEmpty)
            Text('-', style: flowText(Tk.tSm, color: Palette.muted)),
          for (final file in files)
            ArchiveFileRow(
              strings: t,
              file: file,
              onDownload: () => onDownload(file),
            ),
        ],
      ),
    );
  }
}

/// One attached file.
class ArchiveFileRow extends StatelessWidget {
  const ArchiveFileRow({
    super.key,
    required this.strings,
    required this.file,
    required this.onDownload,
  });

  final Strings strings;
  final ArchiveFileDto file;
  final VoidCallback onDownload;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s2),
    child: Row(
      children: [
        Icon(LucideIcons.paperclip, size: 16, color: Palette.muted),
        const SizedBox(width: Tk.s2),
        Expanded(
          child: Text(
            file.fileName,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tSm),
          ),
        ),
        if (file.sizeLabel != null)
          Text(
            file.sizeLabel!,
            textDirection: TextDirection.ltr,
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
        IconButton(
          icon: const Icon(LucideIcons.download, size: 18),
          tooltip: strings('download'),
          onPressed: onDownload,
        ),
      ],
    ),
  );
}
