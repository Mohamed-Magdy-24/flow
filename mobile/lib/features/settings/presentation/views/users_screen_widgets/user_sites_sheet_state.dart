// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../users_screen.dart';

class _UserSitesSheetState extends State<_UserSitesSheet> {
  late final Set<String> _sel = {
    ...(widget.user['siteIds'] as List? ?? const []).cast<String>(),
  };
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(
      Tk.s4,
      Tk.s4,
      Tk.s4,
      MediaQuery.of(context).viewInsets.bottom + Tk.s4,
    ),
    child: SingleChildScrollView(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            '${widget.user['fullName']} · ${t('settings.sites')}',
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          for (final si in widget.sites)
            CheckboxListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: Text(
                '${si['code']} · ${t.isAr ? si['nameAr'] : si['nameEn']}',
                style: flowText(Tk.tSm),
              ),
              value: _sel.contains('${si['id']}'),
              onChanged: (v) => setState(
                () => v == true
                    ? _sel.add('${si['id']}')
                    : _sel.remove('${si['id']}'),
              ),
            ),
          const SizedBox(height: Tk.s3),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            spacing: Tk.s2,
            runSpacing: Tk.s2,
            children: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(false),
                child: Text(t('cancel')),
              ),
              FilledButton(
                onPressed: _busy
                    ? null
                    : () async {
                        setState(() => _busy = true);
                        try {
                          await widget.cubit.setUserSites(
                            '${widget.user['id']}',
                            _sel.toList(),
                          );
                          if (!mounted) return;
                          gToast(context, t('settings.saved'));
                          Navigator.of(context).pop(true);
                        } catch (e) {
                          if (!mounted) return;
                          setState(() => _busy = false);
                          gToast(context, failureText(t, e));
                        }
                      },
                child: Text(t('save')),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}
