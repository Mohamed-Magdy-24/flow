part of '../document_sections.dart';

/// The papers this one came from and the papers it produced, each with its own state.
class LinksSection extends StatelessWidget {
  const LinksSection({
    super.key,
    required this.links,
    required this.t,
    required this.onOpen,
  });
  final PayloadDto links;
  final Strings t;
  final ValueChanged<String> onOpen;

  Widget _group(
    String heading,
    List<PayloadDto> rows,
    String idKey,
    String numberKey,
    String navCodeKey,
    String summaryKey,
    String statusKey,
  ) {
    if (rows.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(heading, style: flowText(Tk.tSm, w: FontWeight.w600)),
        const SizedBox(height: Tk.s2),
        for (final r in rows)
          InkWell(
            onTap: () => onOpen('${r[idKey]}'),
            child: Padding(
              padding: const EdgeInsets.only(bottom: Tk.s2),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          Strings.ltr('${r[numberKey] ?? t('linksNoNumber')}'),
                          style: flowText(Tk.tSm, w: FontWeight.w600),
                        ),
                        if (r[navCodeKey] != null)
                          Text(
                            Strings.ltr('Navision ${r[navCodeKey]}'),
                            style: flowText(Tk.tSm, color: Palette.muted),
                          ),
                        Text(
                          '${r[summaryKey]}',
                          style: flowText(Tk.tSm, color: Palette.muted),
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: Tk.s2),
                  FlowBadge(t('${r[statusKey]}'), tone: Tone.neutral),
                  const SizedBox(width: Tk.s1),
                  FlowBadge(
                    r.boolean('required') == true
                        ? t('linksRequired')
                        : t('linksInformational'),
                    tone: r.boolean('required') == true ? Tone.warning : Tone.success,
                  ),
                ],
              ),
            ),
          ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final parents = _maps(links.value('parents'));
    final children = _maps(links.value('children'));
    if (parents.isEmpty && children.isEmpty) return const SizedBox.shrink();
    return _Section(t('linksTitle'), LucideIcons.link, [
      _group(
        t('linksFrom'),
        parents,
        'parentId',
        'parentNumber',
        'parentNavCode',
        'parentSummary',
        'parentStatus',
      ),
      if (parents.isNotEmpty && children.isNotEmpty)
        const SizedBox(height: Tk.s3),
      _group(
        t('linksProduced'),
        children,
        'childId',
        'childNumber',
        'childNavCode',
        'childSummary',
        'childStatus',
      ),
    ]);
  }
}
