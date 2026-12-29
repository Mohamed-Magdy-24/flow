import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/portal/presentation/dtos/portal_view_dto.dart';

/// Signing in to the Tax Portal: username, password and environment. The
/// password is sealed on the server; this card only collects it.
class PortalConnectCard extends StatelessWidget {
  const PortalConnectCard({
    super.key,
    required this.username,
    required this.password,
    required this.environment,
    required this.onEnvironmentChanged,
    required this.onConnect,
  });

  final TextEditingController username;
  final TextEditingController password;
  final PortalEnvironment environment;
  final ValueChanged<PortalEnvironment> onEnvironmentChanged;
  final VoidCallback onConnect;

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('portal.connectTitle'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('portal.username'),
            required: true,
            controller: username,
            rtlAware: true,
          ),
          FlowField(
            label: t('portal.password'),
            required: true,
            controller: password,
            obscure: true,
            hint: t('portal.passwordHint'),
          ),
          DropdownButton<PortalEnvironment>(
            isExpanded: true,
            value: environment,
            items: [
              for (final option in PortalEnvironment.values)
                DropdownMenuItem(
                  value: option,
                  child: Text(t(option.labelKey)),
                ),
            ],
            onChanged: (value) {
              if (value != null) onEnvironmentChanged(value);
            },
          ),
          const SizedBox(height: Tk.s3),
          FilledButton(onPressed: onConnect, child: Text(t('portal.connect'))),
        ],
      ),
    );
  }
}

/// Title, subtitle and the live-note line at the head of the portal page.
class PortalScreenHead extends StatelessWidget {
  const PortalScreenHead({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          t('portal.title'),
          style: flowText(
            Tk.tDisplay,
            w: FontWeight.w600,
            height: 1.15,
            letter: -0.68,
          ),
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t('portal.subtitle'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s2),
        Text(
          t('portal.liveNote'),
          style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
        ),
        const SizedBox(height: Tk.s4),
      ],
    );
  }
}
