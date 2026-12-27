part of '../document_sections.dart';

/// Every status the type can reach, with the one the paper is standing on marked, like the web's
/// status list. The words come from the type's own list, not from a fixed set in the app.
class StatusListSection extends StatelessWidget {
  const StatusListSection({super.key, required this.doc, required this.t});
  final PayloadDto doc;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final statuses = _maps(doc.value('statuses'));
    final current = PayloadDto.fromDynamic(doc.value('currentStatus'));
    if (statuses.isEmpty) return const SizedBox.shrink();
    String label(PayloadDto e) {
      final own = t.isAr
          ? e.value('nameAr') ?? e.value('nameEn')
          : e.value('nameEn') ?? e.value('nameAr');
      if (own != null && '$own'.isNotEmpty) return '$own';
      // A stage has no name of its own: it is "Stage 3", the words the web uses for it, never a code.
      if (e.value('kind') == 'stage' && e.hasValue('stepNo')) {
        return t('docadmin.stage').replaceAll('{n}', '${e.value('stepNo')}');
      }
      return t('${e.value('code')}');
    }

    return _Section(t('detailStatusList'), LucideIcons.workflow, [
      for (final e in statuses)
        Padding(
          padding: const EdgeInsets.only(bottom: Tk.s1),
          child: Row(
            children: [
              Icon(
                '${e.value('code')}' == '${current.value('code')}'
                    ? LucideIcons.circleDot
                    : LucideIcons.circle,
                size: 14,
                color: '${e.value('code')}' == '${current.value('code')}'
                    ? Palette.accent
                    : Palette.subtle,
              ),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: Text(
                  label(e),
                  style: flowText(
                    Tk.tSm,
                    w: '${e.value('code')}' == '${current.value('code')}'
                        ? FontWeight.w600
                        : FontWeight.w400,
                  ),
                ),
              ),
            ],
          ),
        ),
    ]);
  }
}
