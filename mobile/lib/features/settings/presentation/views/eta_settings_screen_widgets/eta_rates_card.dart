import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/eta_settings_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_tax_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/eta_settings_screen_widgets/eta_identity_fields.dart';

/// One configured rate: code, name, percentage, state, and removal.
class EtaRateRow extends StatelessWidget {
  const EtaRateRow({
    super.key,
    required this.strings,
    required this.row,
    required this.onRemove,
  });

  final Strings strings;
  final EtaTaxCodeDto row;
  final VoidCallback? onRemove;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s2),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${row.codeLabel} · ${row.nameFor(t.isAr)}',
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
                Text(
                  row.rateLabel,
                  textDirection: TextDirection.ltr,
                  style: flowText(Tk.tSm, color: Palette.muted),
                ),
              ],
            ),
          ),
          FlowBadge(
            t(row.active ? 'common.active' : 'common.inactive'),
            tone: row.active ? Tone.success : Tone.neutral,
          ),
          TextButton(onPressed: onRemove, child: Text(t('common.delete'))),
        ],
      ),
    );
  }
}

/// The add-a-rate form under the list. Saving a code/subtype pair
/// that already exists replaces that row.
class EtaRateForm extends StatelessWidget {
  const EtaRateForm({super.key, required this.strings, required this.state});

  final Strings strings;
  final EtaSettingsStateDto state;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<EtaSettingsCubit>();
    final draft = state.taxDraft;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('eta.code'),
          style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
        ),
        DropdownButton<String>(
          isExpanded: true,
          value: draft.code,
          items: [
            for (final code in EtaTaxDraftDto.codes)
              DropdownMenuItem(
                value: code,
                child: Text('$code · ${t('eta.tax.$code')}'),
              ),
          ],
          onChanged: (code) {
            if (code != null) {
              cubit.updateTaxDraft((d) => d.copyWith(code: code));
            }
          },
        ),
        const SizedBox(height: Tk.s3),
        EtaRateFields(strings: t, draft: draft, cubit: cubit),
        CheckboxListTile(
          dense: true,
          contentPadding: EdgeInsets.zero,
          title: Text(t('common.active'), style: flowText(Tk.tSm)),
          value: draft.active,
          onChanged: (value) =>
              cubit.updateTaxDraft((d) => d.copyWith(active: value == true)),
        ),
        FilledButton(
          onPressed: state.saving || !draft.valid ? null : cubit.saveTaxCode,
          child: Text(t('eta.addRate')),
        ),
      ],
    );
  }
}

/// The rates this factory charges: every invoice line picks one of
/// these, and the rate comes from here, never from the paper.
class EtaRatesCard extends StatelessWidget {
  const EtaRatesCard({super.key, required this.strings, required this.state});

  final Strings strings;
  final EtaSettingsStateDto state;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<EtaSettingsCubit>();
    return FlowCard(
      child: Material(
        color: Tk.transparent,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            CardTitle(t('eta.ratesTitle')),
            Text(
              t('eta.ratesHint'),
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
            const SizedBox(height: Tk.s3),
            if (state.taxCodes.isEmpty)
              FlowEmpty(t('eta.noRates'), body: t('eta.noRatesBody')),
            for (final row in state.taxCodes)
              EtaRateRow(
                strings: t,
                row: row,
                onRemove: state.saving ? null : () => cubit.deleteTaxCode(row),
              ),
            const SizedBox(height: Tk.s3),
            EtaRateForm(strings: t, state: state),
          ],
        ),
      ),
    );
  }
}

/// The text of a tax code: subtype, both names and the rate.
class EtaRateFields extends StatelessWidget {
  const EtaRateFields({
    super.key,
    required this.strings,
    required this.draft,
    required this.cubit,
  });

  final Strings strings;
  final EtaTaxDraftDto draft;
  final EtaSettingsCubit cubit;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        EtaTextField(
          label: t('eta.subtype'),
          hint: t('eta.subtypeHint'),
          value: draft.subtype,
          onChanged: (v) => cubit.updateTaxDraft((d) => d.copyWith(subtype: v)),
        ),
        EtaTextField(
          label: t('eta.nameEn'),
          value: draft.nameEn,
          rtlAware: true,
          onChanged: (v) => cubit.updateTaxDraft((d) => d.copyWith(nameEn: v)),
        ),
        EtaTextField(
          label: t('eta.nameAr'),
          value: draft.nameAr,
          rtlAware: true,
          onChanged: (v) => cubit.updateTaxDraft((d) => d.copyWith(nameAr: v)),
        ),
        EtaTextField(
          label: t('eta.rate'),
          hint: t('eta.rateHint'),
          value: draft.rate,
          keyboard: const TextInputType.numberWithOptions(decimal: true),
          onChanged: (v) => cubit.updateTaxDraft((d) => d.copyWith(rate: v)),
        ),
      ],
    );
  }
}
