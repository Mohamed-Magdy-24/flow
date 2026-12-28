import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/notification_prefs_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/quiet_hours_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/quiet_hours_header.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/quiet_hours_snooze_row.dart';

/// Quiet hours and snooze (#23): push and live pings are held, the
/// notification itself still lands in the list. State lives in
/// [QuietHoursCubit]; this card only prints it.
class QuietHoursCard extends StatelessWidget {
  const QuietHoursCard({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => QuietHoursCubit(
      context.read<NotificationPrefsCubit>(),
      context.read<NoticeCubit>(),
    )..load(),
    child: const QuietHoursCardBody(),
  );
}

/// The loaded card; absent entirely until the stored window arrives.
class QuietHoursCardBody extends StatelessWidget {
  const QuietHoursCardBody({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    return BlocSelector<QuietHoursCubit, QuietHoursState, QuietHoursState>(
      selector: (state) => state,
      builder: (context, state) {
        final quiet = state.quiet;
        if (quiet == null) {
          return state.failed
              ? QuietHoursFailedCard(
                  strings: strings,
                  onRetry: context.read<QuietHoursCubit>().load,
                )
              : const SizedBox.shrink();
        }
        final cubit = context.read<QuietHoursCubit>();
        return FlowCard(
          padding: const EdgeInsets.symmetric(
            horizontal: Tk.s4,
            vertical: Tk.s3,
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              QuietHoursHeader(
                strings: strings,
                enabled: quiet.enabled,
                busy: state.busy,
                onToggle: (on) => cubit.save(enabled: on),
              ),
              QuietHoursWindowRow(
                strings: strings,
                quiet: quiet,
                busy: state.busy,
                onPick: (start) =>
                    _pickTime(context, cubit, quiet, start: start),
              ),
              const SizedBox(height: Tk.s2),
              QuietHoursSnoozeRow(
                strings: strings,
                snoozed: quiet.snoozedAt(DateTime.now()),
                busy: state.busy,
                onSnooze: cubit.snooze,
              ),
            ],
          ),
        );
      },
    );
  }
}

Future<void> _pickTime(
  BuildContext context,
  QuietHoursCubit cubit,
  QuietHoursDto quiet, {
  required bool start,
}) async {
  final minute =
      (start ? quiet.startMinute : quiet.endMinute) ?? (start ? 1320 : 420);
  final picked = await showTimePicker(
    context: context,
    initialTime: TimeOfDay(hour: minute ~/ 60, minute: minute % 60),
  );
  if (picked == null) return;
  final value = picked.hour * 60 + picked.minute;
  await cubit.save(
    startMinute: start ? value : null,
    endMinute: start ? null : value,
  );
}

/// The quiet-hours card when its stored window could not be read: it
/// says so and offers a retry instead of vanishing, so the person
/// never reads a missing card as quiet hours being off or absent.
class QuietHoursFailedCard extends StatelessWidget {
  const QuietHoursFailedCard({
    super.key,
    required this.strings,
    required this.onRetry,
  });

  final Strings strings;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) => FlowCard(
    padding: const EdgeInsets.symmetric(horizontal: Tk.s4, vertical: Tk.s3),
    child: Row(
      children: [
        Expanded(
          child: Text(
            strings('failed'),
            style: flowText(Tk.tSm, color: Palette.muted),
          ),
        ),
        TextButton(onPressed: onRetry, child: Text(strings('retry'))),
      ],
    ),
  );
}
