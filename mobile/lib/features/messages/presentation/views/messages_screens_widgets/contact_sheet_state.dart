part of '../messages_screens.dart';

class _ContactSheetState extends State<_ContactSheet> {
  final _q = TextEditingController();
  @override
  Widget build(BuildContext context) {
    final t = widget.t;
    final q = _q.text.trim().toLowerCase();
    final shown = widget.contacts
        .where(
          (c) => q.isEmpty || '${c['full_name']}'.toLowerCase().contains(q),
        )
        .toList();
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Tk.s4,
        Tk.s4,
        Tk.s4,
        MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SizedBox(
        // 420 on a tall phone; shrinks above the keyboard / on a short
        // screen and its list scrolls instead of overflowing.
        height: () {
          final screen = MediaQuery.sizeOf(context).height;
          final keyboard = MediaQuery.of(context).viewInsets.bottom;
          final available = screen - keyboard - Tk.s4 * 2;
          return (screen * 0.85 - keyboard)
              .clamp(0.0, 420.0)
              .clamp(0.0, available < 0 ? 0.0 : available);
        }(),
        child: Column(
          children: [
            FlowField(
              label: t('searchPeople'),
              controller: _q,
              rtlAware: true,
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
            Expanded(
              child: shown.isEmpty
                  ? Center(
                      child: Text(
                        t('noMatches'),
                        style: flowText(Tk.tSm, color: Palette.muted),
                      ),
                    )
                  : ListView(
                      children: [
                        for (final c in shown)
                          ListTile(
                            title: Text(
                              '${c['full_name']}',
                              style: flowText(Tk.tMd, w: FontWeight.w600),
                            ),
                            subtitle: Text(
                              ((c['roles'] as List<dynamic>?) ?? const [])
                                  .map((r) => t('roles.$r'))
                                  .join(' · '),
                              style: flowText(Tk.tXs, color: Palette.muted),
                            ),
                            onTap: () => Navigator.of(context).pop(c),
                          ),
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
