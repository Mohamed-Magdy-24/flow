part of '../settings_screens.dart';

class _DelegationFormState extends State<_DelegationForm> {
  String? _delegate;
  String? _delegator; // null means myself
  DateTime? _start, _end;
  Strings get t => context.read<LocaleCubit>().state;

  Future<DateTime?> _pick(DateTime? initial) async {
    final now = DateTime.now();
    final d = await showDatePicker(
      context: context,
      initialDate: initial ?? now,
      firstDate: now.subtract(const Duration(days: 1)),
      lastDate: now.add(const Duration(days: 3650)),
    );
    if (d == null || !mounted) return null;
    final tm = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(initial ?? now),
    );
    if (tm == null) return null;
    return DateTime(d.year, d.month, d.day, tm.hour, tm.minute);
  }

  String _fmt(DateTime? d) => d == null ? '-' : formatDateTime(d, isAr: t.isAr);

  bool get _valid =>
      _delegate != null &&
      _start != null &&
      _end != null &&
      _end!.isAfter(_start!);

  Future<void> _save() async {
    final ok = await context.read<DelegationFormCubit>().save(
      delegateId: _delegate!,
      delegatorId: _delegator,
      start: _start!,
      end: _end!,
    );
    if (ok && mounted) context.safePop<Object?>(true);
  }

  Widget _body(DelegationFormState form, List<PayloadDto> people) {
    return Padding(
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
              t('delegation.new'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s3),
            if (form.users.isNotEmpty) ...[
              Text(
                t('delegation.delegator'),
                style: flowText(
                  Tk.tSm,
                  w: FontWeight.w500,
                  color: Palette.muted,
                ),
              ),
              const SizedBox(height: Tk.s2),
              DropdownButton<String?>(
                isExpanded: true,
                value: _delegator,
                items: [
                  DropdownMenuItem(
                    value: null,
                    child: Text(
                      t('delegation.myself')
                          .replaceAll('{name}', widget.myName),
                    ),
                  ),
                  for (final u in form.users.where(
                    (u) => u.value('id') != widget.myId,
                  ))
                    DropdownMenuItem(
                      value: '${u.value('id')}',
                      child: Text('${u.value('fullName')}'),
                    ),
                ],
                onChanged: (v) => setState(() => _delegator = v),
              ),
              const SizedBox(height: Tk.s3),
            ],
            Text(
              t('delegation.delegate'),
              style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
            ),
            const SizedBox(height: Tk.s2),
            DropdownButton<String>(
              isExpanded: true,
              value: _delegate,
              hint: Text(t('delegation.chooseDelegate')),
              items: [
                for (final c in people)
                  DropdownMenuItem(
                    value: '${c.value('id')}',
                    child: Text('${c.value('full_name')}'),
                  ),
              ],
              onChanged: (v) => setState(() => _delegate = v),
            ),
            const SizedBox(height: Tk.s3),
            OutlinedButton(
              onPressed: () async {
                final d = await _pick(_start);
                if (d != null) setState(() => _start = d);
              },
              child: Text('${t('delegation.startsAt')}: ${_fmt(_start)}'),
            ),
            const SizedBox(height: Tk.s2),
            OutlinedButton(
              onPressed: () async {
                final d = await _pick(_end ?? _start);
                if (d != null) setState(() => _end = d);
              },
              child: Text('${t('delegation.endsAt')}: ${_fmt(_end)}'),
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
                  onPressed: _valid && !form.busy ? _save : null,
                  child: Text(t('delegation.create')),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final form = context.watch<DelegationFormCubit>().state;
    final people = widget.contacts
        .where((c) => c.value('id') != (_delegator ?? widget.myId))
        .toList();
    return _body(form, people);
  }
}
