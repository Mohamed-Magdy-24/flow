// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../users_screen.dart';

class _UserCreateSheetState extends State<_UserCreateSheet> {
  final _name = TextEditingController(),
      _email = TextEditingController(),
      _password = TextEditingController();
  final Set<String> _roles = {'standard_user'};
  final Set<String> _sites = {};
  String? _dept;
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  bool get _valid =>
      _name.text.trim().length >= 2 &&
      _email.text.trim().contains('@') &&
      _password.text.length >= 8 &&
      _roles.isNotEmpty;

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
            t('settings.createUser'),
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('account.fullName'),
            controller: _name,
            rtlAware: true,
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('account.email'),
            controller: _email,
            keyboard: TextInputType.emailAddress,
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('settings.password'),
            controller: _password,
            obscure: true,
            showLabel: t('showPassword'),
            hideLabel: t('hidePassword'),
            hint: t('settings.passwordHint'),
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: Tk.s3),
          Text(
            t('settings.roles'),
            style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
          ),
          Wrap(
            spacing: Tk.s2,
            children: [
              for (final r in widget.roles)
                FilterChip(
                  label: Text(t('roles.$r')),
                  selected: _roles.contains(r),
                  onSelected: (v) =>
                      setState(() => v ? _roles.add(r) : _roles.remove(r)),
                ),
            ],
          ),
          const SizedBox(height: Tk.s3),
          Text(
            t('settings.sites'),
            style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
          ),
          Wrap(
            spacing: Tk.s2,
            children: [
              for (final si in widget.sites)
                FilterChip(
                  label: Text('${si.value('code')}'),
                  selected: _sites.contains('${si.value('id')}'),
                  onSelected: (v) => setState(
                    () => v
                        ? _sites.add('${si.value('id')}')
                        : _sites.remove('${si.value('id')}'),
                  ),
                ),
            ],
          ),
          const SizedBox(height: Tk.s3),
          DropdownButton<String?>(
            isExpanded: true,
            value: _dept,
            hint: Text(t('settings.department')),
            items: [
              for (final d in widget.depts)
                DropdownMenuItem(
                  value: '${d.value('id')}',
                  child: Text(t.isAr ? '${d.value('nameAr')}' : '${d.value('nameEn')}'),
                ),
            ],
            onChanged: (v) => setState(() => _dept = v),
          ),
          const SizedBox(height: Tk.s4),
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
                onPressed: !_valid || _busy
                    ? null
                    : () async {
                        setState(() => _busy = true);
                        try {
                          await widget.cubit.createUser(
                            PayloadDto({
                              'email': _email.text.trim(),
                              'fullName': _name.text.trim(),
                              'password': _password.text,
                              'roleCodes': _roles.toList(),
                              if (_dept != null) 'departmentId': _dept,
                              if (_sites.isNotEmpty) 'siteIds': _sites.toList(),
                            }),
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
                child: Text(t('settings.createUser')),
              ),
            ],
          ),
        ],
      ),
    ),
  );
}
