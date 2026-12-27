import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/push/push_service.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/push_card_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';

/// Outside-app phone notifications (Android FCM): the explicit opt-in
/// for this device, its honest status, and a test send. The switch
/// registers or unregisters this phone's token for the signed-in
/// account; when Firebase or the server is not set up yet, the status
/// says which. The test-send state lives in [PushCardCubit].
class PushCard extends StatelessWidget {
  const PushCard({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => PushCardCubit(
        context.read<PushService>(),
        context.read<NoticeCubit>(),
      ),
      child: const PushCardBody(),
    );
  }
}

/// The card itself, following the push service's explained status.
class PushCardBody extends StatelessWidget {
  const PushCardBody({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final push = context.read<PushService>();
    return ValueListenableBuilder<PushState>(
      valueListenable: push.state,
      builder: (context, state, _) {
        final card = PushCardDto.fromState(state, strings: strings);
        return FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              PushCardHeader(strings: strings, card: card),
              Text(
                strings('push.body'),
                style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
              ),
              const SizedBox(height: Tk.s2),
              Text(
                card.statusLabel,
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5),
              ),
              if (card.showTest) ...[
                const SizedBox(height: Tk.s3),
                PushTestButton(strings: strings),
              ],
            ],
          ),
        );
      },
    );
  }
}

/// The card title and the opt-in switch for this device.
class PushCardHeader extends StatelessWidget {
  const PushCardHeader({super.key, required this.strings, required this.card});

  final Strings strings;
  final PushCardDto card;

  @override
  Widget build(BuildContext context) {
    final push = context.read<PushService>();
    return Row(
      children: [
        Expanded(
          child: Text(
            strings('push.title'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
        ),
        Switch(
          value: card.on,
          onChanged: card.busy
              ? null
              : (value) => value ? push.enable(strings.code) : push.disable(),
        ),
      ],
    );
  }
}

/// Sends a test push to this account's devices.
class PushTestButton extends StatelessWidget {
  const PushTestButton({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) {
    return BlocSelector<PushCardCubit, PushCardState, bool>(
      selector: (state) => state.testing,
      builder: (context, testing) => Align(
        alignment: AlignmentDirectional.centerStart,
        child: OutlinedButton.icon(
          onPressed: testing ? null : context.read<PushCardCubit>().test,
          icon: const Icon(LucideIcons.send, size: 16),
          label: Text(strings('push.test')),
        ),
      ),
    );
  }
}
