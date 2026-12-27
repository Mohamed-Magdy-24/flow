import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/integrations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen_widgets/integration_sections.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen_widgets/integration_log_filters.dart';
import 'package:flow_mobile/features/settings/presentation/views/outbound_destinations_section.dart';

/// The integrations page: the connections, the outbound destinations,
/// and the log of every call under its two filters.
class IntegrationsBody extends StatelessWidget {
  const IntegrationsBody({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: strings.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: strings('back'),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        actions: [
          LangPill(
            label: strings('language'),
            onPressed: context.read<LocaleCubit>().toggle,
          ),
        ],
      ),
      body: BlocSelector<IntegrationsCubit, IntegrationsState, (Object?, bool)>(
        selector: (state) => (state.error, state.items == null),
        builder: (context, gate) {
          final (error, loading) = gate;
          if (error != null) {
            return ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: [
                FlowCard(
                  child: Text(
                    failureText(strings, error),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              ],
            );
          }
          if (loading) {
            return ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: const [FlowLoadingView(size: 64, inCard: true)],
            );
          }
          return _IntegrationsPage(strings: strings);
        },
      ),
    );
  }
}

class _IntegrationsPage extends StatelessWidget {
  const _IntegrationsPage({required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
      children: [
        PageIn(
          child: Text(
            strings('navIntegrations'),
            style: flowText(
              Tk.tDisplay,
              w: FontWeight.w600,
              height: 1.15,
              letter: -0.68,
            ),
          ),
        ),
        const SizedBox(height: Tk.s2),
        PageIn(
          child: Text(
            strings('integrations.phoneNote'),
            style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
          ),
        ),
        const SizedBox(height: Tk.s4),
        IntegrationConnections(strings: strings),
        const SizedBox(height: Tk.s4),
        const PageIn(child: OutboundDestinationsSection()),
        const SizedBox(height: Tk.s5),
        PageIn(
          child: Text(
            strings('integrations.log'),
            style: flowText(Tk.tLg, w: FontWeight.w600),
          ),
        ),
        const SizedBox(height: Tk.s2),
        IntegrationLogFilters(strings: strings),
        const SizedBox(height: Tk.s4),
        IntegrationCalls(strings: strings),
      ],
    );
  }
}
