// The State mounted guard lives in the State class (_isMounted); the analyzer cannot see it from this extension part.
// ignore_for_file: use_build_context_synchronously
part of '../factories_screen.dart';

class _FactorySheetState extends State<_FactorySheet> {
  late final _code = TextEditingController(
    text: '${widget.site?['code'] ?? ''}',
  );
  late final _en = TextEditingController(
    text: '${widget.site?['nameEn'] ?? ''}',
  );
  late final _ar = TextEditingController(
    text: '${widget.site?['nameAr'] ?? ''}',
  );
  late final _address = TextEditingController(
    text: '${widget.site?['address'] ?? ''}',
  );
  late bool _active = widget.site?['active'] != false;
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  bool get _valid =>
      (widget.site != null ||
          RegExp(r'^[A-Z0-9]{1,8}$').hasMatch(_code.text.trim())) &&
      _en.text.trim().isNotEmpty &&
      _ar.text.trim().isNotEmpty;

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
            widget.site == null
                ? t('settings.newFactory')
                : '${widget.site!['code']}',
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          if (widget.site == null) ...[
            FlowField(
              label: t('common.code'),
              controller: _code,
              hint: t('settings.codeHint'),
              onChanged: (_) => setState(() {}),
            ),
            const SizedBox(height: Tk.s3),
          ],
          FlowField(
            label: t('settings.nameEn'),
            controller: _en,
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('settings.nameAr'),
            controller: _ar,
            rtlAware: true,
            onChanged: (_) => setState(() {}),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(label: t('address'), controller: _address, rtlAware: true),
          if (widget.site != null)
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(t('active'), style: flowText(Tk.tSm)),
              value: _active,
              onChanged: (v) => setState(() => _active = v),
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
                onPressed: !_valid || _busy
                    ? null
                    : () async {
                        setState(() => _busy = true);
                        try {
                          if (widget.site == null) {
                            await widget.cubit.createSite(
                              PayloadDto({
                                'code': _code.text.trim(),
                                'nameEn': _en.text.trim(),
                                'nameAr': _ar.text.trim(),
                                if (_address.text.trim().isNotEmpty)
                                  'address': _address.text.trim(),
                              }),
                            );
                          } else {
                            await widget.cubit.updateSite(
                              '${widget.site!['id']}',
                              PayloadDto({
                                'nameEn': _en.text.trim(),
                                'nameAr': _ar.text.trim(),
                                'address': _address.text.trim(),
                                'active': _active,
                              }),
                            );
                          }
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
