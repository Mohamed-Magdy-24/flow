import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegation_form_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/delegation_person_picker.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/delegation_window_actions.dart';

/// Who approves for whom, and from when to when. The delegator picker
/// only appears when the account may act for someone else. The
/// selections live in [DelegationFormCubit]; only the date/time
/// pickers stay here.
class DelegationForm extends StatelessWidget {
  const DelegationForm({
    super.key,
    required this.contacts,
    required this.myId,
    required this.myName,
  });

  final List<DelegationPersonDto> contacts;
  final String? myId;
  final String myName;

  Future<DateTime?> _pick(BuildContext context, DateTime? initial) async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: initial ?? now,
      firstDate: now.subtract(const Duration(days: 1)),
      lastDate: now.add(const Duration(days: 3650)),
    );
    if (date == null || !context.mounted) return null;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(initial ?? now),
    );
    if (time == null) return null;
    return DateTime(date.year, date.month, date.day, time.hour, time.minute);
  }

  Future<void> _save(BuildContext context) async {
    final ok = await context.read<DelegationFormCubit>().save();
    if (ok && context.mounted) FlowPop.safePop<Object?>(context, true);
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    final cubit = context.read<DelegationFormCubit>();
    return BlocSelector<
      DelegationFormCubit,
      DelegationFormState,
      DelegationFormState
    >(
      selector: (state) => state,
      builder: (context, form) {
        final lists = DelegationPeopleDto.fromLists(
          contacts: contacts,
          users: form.users,
          myId: myId,
          delegatorId: form.delegatorId,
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
                    value: form.delegatorId,
                    items: [
                      DropdownMenuItem(
                        value: null,
                        child: Text(
                          strings('delegation.myself')
                              .replaceAll('{name}', myName),
                        ),
                      ),
                      ...delegationPersonItems(lists.delegators),
                    ],
                    onChanged: cubit.setDelegator,
                  ),
                  const SizedBox(height: Tk.s3),
                ],
                DelegationPersonPicker<String>(
                  label: strings('delegation.delegate'),
                  value: form.delegateId,
                  hint: Text(strings('delegation.chooseDelegate')),
                  items: delegationPersonItems(lists.people),
                  onChanged: cubit.setDelegate,
                ),
                const SizedBox(height: Tk.s3),
                DelegationWindowActions(
                  strings: strings,
                  draft: form.draft,
                  busy: form.busy,
                  onPickStart: () async {
                    final picked = await _pick(context, form.start);
                    if (picked != null) cubit.setStart(picked);
                  },
                  onPickEnd: () async {
                    final picked = await _pick(context, form.end ?? form.start);
                    if (picked != null) cubit.setEnd(picked);
                  },
                  onSave: () => _save(context),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
