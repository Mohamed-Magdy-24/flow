import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegation_form_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/delegation_person_picker.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/delegation_window_actions.dart';

/// Who approves for whom, and from when to when. The delegator picker
/// only appears when the account may act for someone else.
class DelegationForm extends StatefulWidget {
  const DelegationForm({
    super.key,
    required this.contacts,
    required this.myId,
    required this.myName,
  });

  final List<PayloadDto> contacts;
  final String? myId;
  final String myName;

  @override
  State<DelegationForm> createState() => _DelegationFormState();
}

class _DelegationFormState extends State<DelegationForm> {
  String? _delegate;
  String? _delegator; // null means myself
  DateTime? _start;
  DateTime? _end;

  Strings get _strings => context.read<LocaleCubit>().state;

  DelegationDraftDto get _draft => DelegationDraftDto(
    delegateId: _delegate,
    delegatorId: _delegator,
    start: _start,
    end: _end,
  );

  Future<DateTime?> _pick(DateTime? initial) async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: initial ?? now,
      firstDate: now.subtract(const Duration(days: 1)),
      lastDate: now.add(const Duration(days: 3650)),
    );
    if (date == null || !mounted) return null;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(initial ?? now),
    );
    if (time == null) return null;
    return DateTime(date.year, date.month, date.day, time.hour, time.minute);
  }

  Future<void> _save() async {
    final ok = await context.read<DelegationFormCubit>().save(
      delegateId: _delegate!,
      delegatorId: _delegator,
      start: _start!,
      end: _end!,
    );
    if (ok && mounted) context.safePop<Object?>(true);
  }

  @override
  Widget build(BuildContext context) {
    final strings = _strings;
    return BlocSelector<
      DelegationFormCubit,
      DelegationFormState,
      DelegationFormState
    >(
      selector: (state) => state,
      builder: (context, form) {
        final lists = DelegationPeopleDto.fromLists(
          contacts: widget.contacts,
          users: form.users,
          myId: widget.myId,
          delegatorId: _delegator,
        );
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
                  strings('delegation.new'),
                  style: flowText(Tk.tLg, w: FontWeight.w600),
                ),
                const SizedBox(height: Tk.s3),
                if (form.users.isNotEmpty) ...[
                  DelegationPersonPicker<String?>(
                    label: strings('delegation.delegator'),
                    value: _delegator,
                    items: [
                      DropdownMenuItem(
                        value: null,
                        child: Text(
                          strings('delegation.myself')
                              .replaceAll('{name}', widget.myName),
                        ),
                      ),
                      ...delegationPersonItems(lists.delegators),
                    ],
                    onChanged: (value) => setState(() => _delegator = value),
                  ),
                  const SizedBox(height: Tk.s3),
                ],
                DelegationPersonPicker<String>(
                  label: strings('delegation.delegate'),
                  value: _delegate,
                  hint: Text(strings('delegation.chooseDelegate')),
                  items: delegationPersonItems(lists.people),
                  onChanged: (value) => setState(() => _delegate = value),
                ),
                const SizedBox(height: Tk.s3),
                DelegationWindowActions(
                  strings: strings,
                  draft: _draft,
                  busy: form.busy,
                  onPickStart: () async {
                    final picked = await _pick(_start);
                    if (picked != null) setState(() => _start = picked);
                  },
                  onPickEnd: () async {
                    final picked = await _pick(_end ?? _start);
                    if (picked != null) setState(() => _end = picked);
                  },
                  onSave: _save,
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
