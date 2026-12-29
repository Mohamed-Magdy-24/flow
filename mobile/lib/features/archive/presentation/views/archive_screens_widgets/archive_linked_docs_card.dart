import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

/// The live documents linked to the record.
class ArchiveLinkedDocsCard extends StatelessWidget {
  const ArchiveLinkedDocsCard({
    super.key,
    required this.strings,
    required this.links,
    required this.canUpload,
    required this.onLink,
    required this.onOpenDoc,
    required this.onUnlink,
  });

  final Strings strings;
  final List<ArchiveLinkDto> links;
  final bool canUpload;
  final VoidCallback onLink;
  final void Function(String id) onOpenDoc;
  final void Function(String documentId) onUnlink;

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
                  t('archive.linkedDocs'),
                  style: flowText(Tk.tMd, w: FontWeight.w600),
                ),
              ),
              if (canUpload)
                TextButton(onPressed: onLink, child: Text(t('archive.link'))),
            ],
          ),
          const SizedBox(height: Tk.s2),
          if (links.isEmpty)
            Text(
              t('archive.noLinks'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          for (final link in links)
            ArchiveLinkRow(
              strings: t,
              link: link,
              canUpload: canUpload,
              onOpenDoc: onOpenDoc,
              onUnlink: onUnlink,
            ),
        ],
      ),
    );
  }
}

/// One linked live document.
class ArchiveLinkRow extends StatelessWidget {
  const ArchiveLinkRow({
    super.key,
    required this.strings,
    required this.link,
    required this.canUpload,
    required this.onOpenDoc,
    required this.onUnlink,
  });

  final Strings strings;
  final ArchiveLinkDto link;
  final bool canUpload;
  final void Function(String id) onOpenDoc;
  final void Function(String documentId) onUnlink;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Expanded(
        child: Semantics(
          button: true,
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => onOpenDoc(link.documentId),
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: Tk.s2),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    link.number,
                    textDirection: TextDirection.ltr,
                    style: flowText(Tk.tSm, w: FontWeight.w600),
                  ),
                  Text(
                    link.summary,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: flowText(Tk.tXs, color: Palette.muted),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      if (canUpload)
        IconButton(
          icon: const Icon(LucideIcons.unlink, size: 18),
          tooltip: strings('archive.unlink'),
          onPressed: () => onUnlink(link.documentId),
        ),
    ],
  );
}
