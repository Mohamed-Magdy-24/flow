import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegation_form_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/delegation_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/delegation_person_picker.dart';

/// The two pickers: who is delegating, and who acts for them. The delegator
/// row only appears when the account may act for somebody else.
class DelegationPeopleFields extends StatelessWidget {
  const DelegationPeopleFields({
    super.key,
    required this.strings,
    required this.lists,
    required this.form,
    required this.myName,
    required this.onDelegator,
    required this.onDelegate,
  });

  final Strings strings;
  final DelegationPeopleDto lists;
  final DelegationFormState form;
  final String myName;
  final ValueChanged<String?> onDelegator;
  final ValueChanged<String?> onDelegate;

  @override
  Widget build(BuildContext context) => Column(
    mainAxisSize: MainAxisSize.min,
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      if (form.users.isNotEmpty) ...[
        DelegationPersonPicker<String?>(
          label: strings('delegation.delegator'),
          value: form.delegatorId,
          items: [
            DropdownMenuItem(
              value: null,
              child: Text(
                strings('delegation.myself').replaceAll('{name}', myName),
              ),
            ),
            ...delegationPersonItems(lists.delegators),
          ],
          onChanged: onDelegator,
        ),
        const SizedBox(height: Tk.s3),
      ],
      DelegationPersonPicker<String>(
        label: strings('delegation.delegate'),
        value: form.delegateId,
        hint: Text(strings('delegation.chooseDelegate')),
        items: delegationPersonItems(lists.people),
        onChanged: onDelegate,
      ),
    ],
  );
}
