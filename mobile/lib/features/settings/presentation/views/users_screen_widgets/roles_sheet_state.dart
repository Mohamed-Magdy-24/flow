// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../users_screen.dart';

class _RolesSheetState extends State<_RolesSheet> {
  late final Set<String> _sel = {
    ...(widget.user.value('roleCodes') as List? ?? const []).cast<String>(),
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
            t('settings.editRolesFor')
                .replaceAll('{name}', '${widget.user.value('fullName')}'),
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          for (final r in widget.roles)
            CheckboxListTile(
              dense: true,
              contentPadding: EdgeInsets.zero,
              title: Text(t('roles.$r'), style: flowText(Tk.tSm)),
              value: _sel.contains(r),
              onChanged: (v) =>
                  setState(() => v == true ? _sel.add(r) : _sel.remove(r)),
            ),
          const SizedBox(height: Tk.s3),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            spacing: Tk.s2,
            runSpacing: Tk.s2,
            children: [
              TextButton(
                onPressed: () => context.safePop<Object?>(false),
                child: Text(t('cancel')),
              ),
              FilledButton(
                onPressed: _sel.isEmpty || _busy
                    ? null
                    : () async {
                        setState(() => _busy = true);
                        try {
                          await widget.cubit.setUserRoles(
                            '${widget.user.value('id')}',
                            _sel.toList(),
                          );
                          if (!mounted) return;
                          gToast(context, t('settings.saved'));
                          context.safePop<Object?>(true);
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
