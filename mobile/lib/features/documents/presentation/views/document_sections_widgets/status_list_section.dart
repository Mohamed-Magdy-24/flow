part of '../document_sections.dart';

/// Every status the type can reach, with the one the paper is standing on marked, like the web's
/// status list. The words come from the type's own list, not from a fixed set in the app.
class StatusListSection extends StatelessWidget {
  const StatusListSection({super.key, required this.doc, required this.t});
  final PayloadDto doc;
  final Strings t;

  @override
  Widget build(BuildContext context) {
    final statuses = _maps(doc['statuses']);
    final current = PayloadDto.fromDynamic(doc['currentStatus']);
    if (statuses.isEmpty) return const SizedBox.shrink();
    String label(PayloadDto e) {
      final own = t.isAr
          ? e['nameAr'] ?? e['nameEn']
          : e['nameEn'] ?? e['nameAr'];
      if (own != null && '$own'.isNotEmpty) return '$own';
      // A stage has no name of its own: it is "Stage 3", the words the web uses for it, never a code.
      if (e['kind'] == 'stage' && e.hasValue('stepNo')) {
        return t('docadmin.stage').replaceAll('{n}', '${e['stepNo']}');
      }
      return t('${e['code']}');
    }

    return _Section(t('detailStatusList'), LucideIcons.workflow, [
      for (final e in statuses)
        Padding(
          padding: const EdgeInsets.only(bottom: Tk.s1),
          child: Row(
            children: [
              Icon(
                '${e['code']}' == '${current['code']}'
                    ? LucideIcons.circleDot
                    : LucideIcons.circle,
                size: 14,
                color: '${e['code']}' == '${current['code']}'
                    ? Palette.accent
                    : Palette.subtle,
              ),
              const SizedBox(width: Tk.s2),
              Expanded(
                child: Text(
                  label(e),
                  style: flowText(
                    Tk.tSm,
                    w: '${e['code']}' == '${current['code']}'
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
