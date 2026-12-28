import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/outbound_destinations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/outbound_destination_queue.dart';
import 'package:flow_mobile/features/settings/presentation/views/outbound_destination_request_form.dart';

/// Addresses Flow may call, on the integrations screen: pick an approved
/// one, ask for a new one (it waits, and nothing is called), and — for an
/// integration administrator — decide the queue. The registry list is an
/// administrator read, so a refused list simply means no queue here; the
/// request form stays open to any signed-in account. The list, the
/// request and the text controllers live in [OutboundDestinationsCubit].
class OutboundDestinationsPanel extends StatelessWidget {
  const OutboundDestinationsPanel({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => OutboundDestinationsCubit(
      context.read<AdminRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const OutboundDestinationsBody(),
  );
}

/// The panel itself: title, the request form, and the decision queue
/// when this account may read the registry.
class OutboundDestinationsBody extends StatelessWidget {
  const OutboundDestinationsBody({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<OutboundDestinationsCubit>();
    return BlocSelector<
      OutboundDestinationsCubit,
      OutboundDestinationsState,
      OutboundDestinationsState
    >(
      selector: (state) => state,
      builder: (context, state) {
        final destinations = state.destinations;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              t('destinations.title'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s2),
            Text(
              t('destinations.hint'),
              style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
            ),
            const SizedBox(height: Tk.s3),
            DestinationRequestForm(
              t: t,
              url: cubit.url,
              note: cubit.note,
              purpose: state.purpose,
              approved: state.approved,
              showPicker: destinations != null,
              busy: state.busy,
              answer: state.answer,
              onPick: cubit.pick,
              onPurpose: cubit.setPurpose,
              onRequest: cubit.request,
            ),
            if (destinations != null) ...[
              const SizedBox(height: Tk.s5),
              DestinationQueue(
                t: t,
                destinations: destinations,
                onDecided: cubit.load,
              ),
            ],
          ],
        );
      },
    );
  }
}
