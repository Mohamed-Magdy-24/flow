part of '../document_screen.dart';

extension _DocumentViewParts4 on _DocumentView {
  Future<void> _transfer(BuildContext context) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final id = await pickPerson(context, title: t('g.transferTitle'));
    if (id == null) return;
    await cubit.transfer(id);
  }

  /// One custody-trail line: the kind in words, its stage when it has one (a hand-over has
  /// none), and who it names. A kind the catalogue does not know reads as its code, never as
  /// the lookup key.
  String _trailLine(Strings t, Map<String, dynamic> e) {
    final kind = '${e['kind']}';
    final label = t('kind.$kind');
    return [
      label == 'kind.$kind' ? kind : label,
      if (e['step'] != null) '${t('stageN')} ${e['step']}',
      if (e['actor'] != null) Strings.iso('${e['actor']}'),
    ].join(' · ');
  }

  String _holders(List<dynamic> holders, Strings t) => holders
      .map((h) {
        final m = h as Map<String, dynamic>;
        final name = Strings.iso(m['name'] as String);
        final on = m['onBehalfOfName'] as String?;
        return on == null
            ? name
            : '$name (${t('onBehalf')} ${Strings.iso(on)})';
      })
      .join(t.isAr ? '، ' : ', ');

  /// Records who holds the paper original and where it is. tracking.paper accounts only; the server enforces it too.
  Future<void> _editPaper(
    BuildContext context,
    Map<String, dynamic> paper,
  ) async {
    final t = _t(context);
    final cubit = _cubit(context);
    final holder = TextEditingController(text: '${paper['holder'] ?? ''}');
    final location = TextEditingController(text: '${paper['location'] ?? ''}');
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text(t('trackingPaperTitle')),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              FlowField(
                label: t('paperHolder'),
                controller: holder,
                rtlAware: true,
              ),
              const SizedBox(height: Tk.s3),
              FlowField(
                label: t('paperLocation'),
                controller: location,
                rtlAware: true,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(c, false),
            child: Text(t('cancel')),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(c, true),
            child: Text(t('save')),
          ),
        ],
      ),
    );
    if (ok != true) return;
    await cubit.savePaper(holder: holder.text, location: location.text);
  }
}
