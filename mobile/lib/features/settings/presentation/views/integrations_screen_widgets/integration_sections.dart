import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/integrations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/integration_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen_widgets/integration_call_detail_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen_widgets/integration_call_row.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen_widgets/integration_connection_card.dart';

/// The connections list, or the empty line in its place.
class IntegrationConnections extends StatelessWidget {
  const IntegrationConnections({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      IntegrationsCubit,
      IntegrationsState,
      List<PayloadDto>?
    >(
      selector: (state) => state.items,
      builder: (context, items) {
        final connections = IntegrationConnectionDto.listFromPayloads(
          items ?? const [],
        );
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (connections.isEmpty)
              PageIn(
                child: FlowCard(
                  child: Text(
                    strings('integrations.empty'),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              ),
            for (final connection in connections)
              IntegrationConnectionCard(
                strings: strings,
                connection: connection,
              ),
          ],
        );
      },
    );
  }
}

class IntegrationCalls extends StatelessWidget {
  const IntegrationCalls({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      IntegrationsCubit,
      IntegrationsState,
      List<PayloadDto>?
    >(
      selector: (state) => state.calls,
      builder: (context, payloads) {
        final calls = IntegrationCallDto.listFromPayloads(payloads ?? const []);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (calls.isEmpty)
              PageIn(
                child: FlowCard(
                  child: Text(
                    strings('integrations.noCalls'),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              ),
            for (final call in calls)
              IntegrationCallRow(
                strings: strings,
                call: call,
                onTap: () => openIntegrationCall(
                  context,
                  strings,
                  call,
                  () => context.read<IntegrationsCubit>().replay(call),
                ),
              ),
          ],
        );
      },
    );
  }
}
