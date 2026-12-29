import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/eta_settings_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_settings_dto.dart';

import 'package:flow_mobile/features/settings/presentation/views/eta_settings_screen_widgets/eta_identity_fields.dart';

/// The registered address, floor and room included: every part the
/// profile carries is editable here, so a save never drops one.
class EtaAddressFields extends StatelessWidget {
  const EtaAddressFields({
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
          label: t('eta.governate'),
          value: draft.governate,
          rtlAware: true,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(governate: v)),
        ),
        EtaTextField(
          label: t('eta.regionCity'),
          value: draft.regionCity,
          rtlAware: true,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(regionCity: v)),
        ),
        EtaTextField(
          label: t('eta.street'),
          value: draft.street,
          rtlAware: true,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(street: v)),
        ),
        EtaAddressDetailFields(strings: t, draft: draft, cubit: cubit),
        EtaTextField(
          label: t('eta.landmark'),
          value: draft.landmark,
          rtlAware: true,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(landmark: v)),
        ),
        EtaTextField(
          label: t('eta.additionalInformation'),
          value: draft.additionalInformation,
          rtlAware: true,
          onChanged: (v) =>
              cubit.updateDraft((d) => d.copyWith(additionalInformation: v)),
        ),
      ],
    );
  }
}

/// Environment and the ERP credentials. The secret is written once
/// and never shown again; the field starts empty and stays empty
/// unless it is being replaced.
class EtaCredentialFields extends StatelessWidget {
  const EtaCredentialFields({
    super.key,
    required this.strings,
    required this.draft,
    required this.hasClientSecret,
  });

  final Strings strings;
  final EtaProfileDraftDto draft;
  final bool hasClientSecret;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<EtaSettingsCubit>();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('eta.environment'),
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        DropdownButton<EtaEnvironment>(
          isExpanded: true,
          value: draft.environment,
          items: [
            for (final environment in EtaEnvironment.values)
              DropdownMenuItem(
                value: environment,
                child: Text(t(environment.labelKey)),
              ),
          ],
          onChanged: (environment) {
            if (environment != null) {
              cubit.updateDraft((d) => d.copyWith(environment: environment));
            }
          },
        ),
        Text(
          t('eta.environmentHint'),
          style: flowText(Tk.tXs, color: Palette.muted),
        ),
        const SizedBox(height: Tk.s3),
        EtaTextField(
          label: t('eta.clientId'),
          hint: t('eta.clientIdHint'),
          value: draft.clientId,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(clientId: v)),
        ),
        EtaTextField(
          label: t('eta.clientSecret'),
          hint: hasClientSecret
              ? t('eta.clientSecretStored')
              : t('eta.clientSecretHint'),
          value: draft.clientSecret,
          obscure: true,
          strings: t,
          onChanged: (v) =>
              cubit.updateDraft((d) => d.copyWith(clientSecret: v)),
        ),
        EtaTextField(
          label: t('eta.verificationUrl'),
          hint: t('eta.verificationUrlHint'),
          value: draft.verificationUrlTemplate,
          keyboard: TextInputType.url,
          onChanged: (v) =>
              cubit.updateDraft((d) => d.copyWith(verificationUrlTemplate: v)),
        ),
      ],
    );
  }
}

/// The building-level part of the address: number, postal code, floor and room.
class EtaAddressDetailFields extends StatelessWidget {
  const EtaAddressDetailFields({
    super.key,
    required this.strings,
    required this.draft,
    required this.cubit,
  });

  final Strings strings;
  final EtaProfileDraftDto draft;
  final EtaSettingsCubit cubit;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      children: [
        EtaTextField(
          label: t('eta.buildingNumber'),
          value: draft.buildingNumber,
          onChanged: (v) =>
              cubit.updateDraft((d) => d.copyWith(buildingNumber: v)),
        ),
        EtaTextField(
          label: t('eta.postalCode'),
          value: draft.postalCode,
          keyboard: TextInputType.number,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(postalCode: v)),
        ),
        EtaTextField(
          label: t('eta.floor'),
          value: draft.floor,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(floor: v)),
        ),
        EtaTextField(
          label: t('eta.room'),
          value: draft.room,
          onChanged: (v) => cubit.updateDraft((d) => d.copyWith(room: v)),
        ),
      ],
    );
  }
}
