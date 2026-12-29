import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/notification_prefs_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/push_card.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/quiet_hours_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Which events land in the notifications list: the push opt-in for
/// this device, then every event the system can emit, saved one tap at
/// a time.
class NotificationPrefsView extends StatelessWidget {
  const NotificationPrefsView({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final cubit = context.read<NotificationPrefsCubit>();
    return Scaffold(
      appBar: adminBar(strings, context),
      body:
          BlocSelector<
            NotificationPrefsCubit,
            ResourceState<Set<String>>,
            ResourceState<Set<String>>
          >(
            selector: (state) => state,
            builder: (context, state) {
              final muted = state is ResourceLoaded<Set<String>>
                  ? state.data
                  : null;
              if (muted == null) {
                return NotificationPrefsPlaceholder(strings: strings, state: state);
              }
              final prefs = NotificationPrefsDto.fromMuted(
                muted,
                strings: strings,
              );
              return ListView(
                padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
                children: [
                  NotificationPrefsIntro(strings: strings),
                  const PushCard(),
                  const SizedBox(height: Tk.s3),
                  const QuietHoursCard(),
                  const SizedBox(height: Tk.s3),
                  FlowCard(
                    padding: const EdgeInsets.symmetric(
                      horizontal: Tk.s4,
                      vertical: Tk.s2,
                    ),
                    child: Column(
                      children: [
                        for (final row in prefs.rows)
                          _NotificationEventRow(
                            row: row,
                            onChanged: (on) =>
                                cubit.toggle(row.event.wire, !on),
                          ),
                      ],
                    ),
                  ),
                ],
              );
            },
          ),
    );
  }
}

class _NotificationEventRow extends StatelessWidget {
  const _NotificationEventRow({required this.row, required this.onChanged});

  final NotificationEventRowDto row;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(child: Text(row.label, style: flowText(Tk.tSm))),
        Text(row.stateLabel, style: flowText(Tk.tXs, color: Palette.muted)),
        Switch(value: row.enabled, onChanged: onChanged),
      ],
    );
  }
}

/// The loading or failed face of the preferences list.
class NotificationPrefsPlaceholder extends StatelessWidget {
  const NotificationPrefsPlaceholder({
    super.key,
    required this.strings,
    required this.state,
  });

  final Strings strings;
  final ResourceState<Set<String>> state;

  @override
  Widget build(BuildContext context) => Center(
    child: state is! ResourceFailed<Set<String>>
        ? const FlowLoading(size: 64)
        : Text(
            (state as ResourceFailed<Set<String>>).failure.sentence(strings),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
  );
}

/// The page title and its one-line explanation.
class NotificationPrefsIntro extends StatelessWidget {
  const NotificationPrefsIntro({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.start,
    children: [
      Text(
        strings('notifprefs.title'),
        style: flowText(
          Tk.tDisplay,
          w: FontWeight.w600,
          height: 1.15,
          letter: -0.68,
        ),
      ),
      const SizedBox(height: Tk.s2),
      Text(
        strings('notifprefs.subtitle'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
      const SizedBox(height: Tk.s4),
    ],
  );
}
