import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/eta_settings_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_tax_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/eta_settings_screen_widgets/eta_address_fields.dart';
import 'package:flow_mobile/features/settings/presentation/views/eta_settings_screen_widgets/eta_identity_fields.dart';
import 'package:flow_mobile/features/settings/presentation/views/eta_settings_screen_widgets/eta_rates_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// E-invoicing settings: what the Tax Authority knows about a
/// factory, and the rates it charges — the web screen on the phone,
/// through its endpoints. Shown only to the etaSettings grant; the
/// server refuses everyone else, and the secret never comes back.
class EtaSettingsScreen extends StatelessWidget {
  const EtaSettingsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => EtaSettingsCubit(
      context.read<AdminRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const EtaSettingsView(),
  );
}

/// Which factory's identity is being edited, and how its papers are
/// numbered in the reference ETA keeps.
class EtaFactoryPicker extends StatelessWidget {
  const EtaFactoryPicker({
    super.key,
    required this.strings,
    required this.state,
  });

  final Strings strings;
  final EtaSettingsStateDto state;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<EtaSettingsCubit>();
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('eta.factory'),
            style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted),
          ),
          DropdownButton<String>(
            isExpanded: true,
            value: state.siteId.isEmpty ? null : state.siteId,
            items: [
              for (final site in state.sites)
                DropdownMenuItem(
                  value: site.id,
                  child: Text(
                    '${t.isAr ? site.nameAr ?? site.nameEn : site.nameEn ?? site.nameAr}'
                    '${(site.code ?? '').isEmpty ? '' : ' (${site.code})'}',
                  ),
                ),
            ],
            onChanged: (siteId) {
              if (siteId != null) cubit.selectSite(siteId);
            },
          ),
          Text(
            t('eta.serialPattern')
                .replaceAll('{code}', state.site?.code ?? '—'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
        ],
      ),
    );
  }
}

/// The identity card: registration, address and credentials, saved
/// together as one profile.
class EtaIdentityCard extends StatelessWidget {
  const EtaIdentityCard({
    super.key,
    required this.strings,
    required this.state,
  });

  final Strings strings;
  final EtaSettingsStateDto state;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    final cubit = context.read<EtaSettingsCubit>();
    final hasSecret = state.profile?.hasClientSecret ?? false;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CardTitle(t('eta.identityTitle')),
          EtaIdentityFields(strings: t, draft: state.draft),
          EtaAddressFields(strings: t, draft: state.draft),
          EtaCredentialFields(
            strings: t,
            draft: state.draft,
            hasClientSecret: hasSecret,
          ),
          Row(
            children: [
              FilledButton(
                onPressed: state.canSaveProfile ? cubit.saveProfile : null,
                child: Text(t('common.save')),
              ),
              if (hasSecret) ...[
                const SizedBox(width: Tk.s3),
                FlowBadge(t('eta.secretStored'), tone: Tone.success),
              ],
            ],
          ),
        ],
      ),
    );
  }
}

/// Factory picker, identity and rates, in the web screen's order.
class EtaSettingsView extends StatelessWidget {
  const EtaSettingsView({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: adminBar(t, context),
      body:
          BlocSelector<
            EtaSettingsCubit,
            EtaSettingsStateDto,
            EtaSettingsStateDto
          >(
            selector: (state) => state,
            builder: (context, state) => ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                adminPageTitle(
                  t,
                  t('eta.settingsTitle'),
                  t('eta.settingsSubtitle'),
                ),
                const SizedBox(height: Tk.s4),
                if (state.loading) FlowLoadingView(size: 64, inCard: true),
                if (state.failure case final failure?)
                  FlowFailed(
                    message: failureText(t, failure),
                    onRetry: () => context.read<EtaSettingsCubit>().load(),
                    retryLabel: t('retry'),
                  ),
                if (!state.loading && state.failure == null) ...[
                  EtaFactoryPicker(strings: t, state: state),
                  const SizedBox(height: Tk.s4),
                  EtaIdentityCard(strings: t, state: state),
                  const SizedBox(height: Tk.s4),
                  EtaRatesCard(strings: t, state: state),
                ],
              ],
            ),
          ),
    );
  }
}
