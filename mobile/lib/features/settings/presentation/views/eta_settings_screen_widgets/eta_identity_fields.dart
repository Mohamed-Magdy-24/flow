import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/eta_settings_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_settings_dto.dart';

/// One labelled field of the identity form, wired to the draft.
class EtaTextField extends StatelessWidget {
  const EtaTextField({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
    this.hint,
    this.keyboard,
    this.rtlAware = false,
    this.obscure = false,
    this.strings,
  });

  final String label;
  final String value;
  final ValueChanged<String> onChanged;
  final String? hint;
  final TextInputType? keyboard;
  final bool rtlAware;
  final bool obscure;
  final Strings? strings;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: Tk.s3),
    child: FlowField(
      label: label,
      hint: hint,
      initialValue: value,
      keyboard: keyboard,
      rtlAware: rtlAware,
      obscure: obscure,
      showLabel: obscure ? strings?.call('common.showPassword') : null,
      hideLabel: obscure ? strings?.call('common.hidePassword') : null,
      onChanged: onChanged,
    ),
  );
}

/// Registration number, registered name, activity and branch: what
/// the Tax Authority knows this factory by. Nothing has a default.
class EtaIdentityFields extends StatelessWidget {
  const EtaIdentityFields({
    super.key,
    required this.strings,
    required this.draft,
  });

  final Strings strings;
  final EtaProfileDraftDto draft;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<EtaSettingsCubit>();
    return Column(
      children: [
        EtaTextField(
          label: t('eta.rin'),
          hint: t('eta.rinHint'),
          value: draft.rin,
          keyboard: TextInputType.number,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(rin: v)),
        ),
        EtaTextField(
          label: t('eta.registeredName'),
          value: draft.name,
          rtlAware: true,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(name: v)),
        ),
        EtaTextField(
          label: t('eta.activityCode'),
          hint: t('eta.activityCodeHint'),
          value: draft.activityCode,
          keyboard: TextInputType.number,
          onChanged: (v) =>
              cubit.updateDraft((d) => d.copyWith(activityCode: v)),
        ),
        EtaTextField(
          label: t('eta.branchId'),
          hint: t('eta.branchIdHint'),
          value: draft.branchId,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(branchId: v)),
        ),
        EtaTextField(
          label: t('eta.serialPrefix'),
          hint: t('eta.serialPrefixHint'),
          value: draft.serialPrefix,
          onChanged: (v) =>
              cubit.updateDraft((d) => d.copyWith(serialPrefix: v)),
        ),
      ],
    );
  }
}
