import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/integrations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/integration_dto.dart';

/// The call log's direction and state pickers.
class IntegrationLogFilters extends StatelessWidget {
  const IntegrationLogFilters({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      IntegrationsCubit,
      IntegrationsState,
      (IntegrationDirectionFilter, IntegrationStateFilter)
    >(
      selector: (state) => (state.direction, state.stateFilter),
      builder: (context, filters) {
        final (direction, stateFilter) = filters;
        return PageIn(
          child: Row(
            children: [
              Expanded(
                child: FlowPicker(
                  label: strings('integrations.direction'),
                  placeholder: strings('common.all'),
                  value: direction.wire.isEmpty ? null : direction.wire,
                  options: () => {
                    '': strings('common.all'),
                    'outbound': strings('integrations.outbound'),
                    'inbound': strings('integrations.inbound'),
                  },
                  onChanged: (value) =>
                      context.read<IntegrationsCubit>().setDirection(
                        IntegrationDirectionFilter.values.firstWhere(
                          (filter) => filter.wire == value,
                          orElse: () => IntegrationDirectionFilter.all,
                        ),
                      ),
                ),
              ),
              const SizedBox(width: Tk.s3),
              Expanded(
                child: FlowPicker(
                  label: strings('common.status'),
                  placeholder: strings('common.all'),
                  value: stateFilter.wire.isEmpty ? null : stateFilter.wire,
                  options: () => {
                    '': strings('common.all'),
                    'pending': strings('integrations.stateKind.pending'),
                    'delivered': strings('integrations.stateKind.delivered'),
                    'failed': strings('integrations.stateKind.failed'),
                    'dead': strings('integrations.stateKind.dead'),
                  },
                  onChanged: (value) =>
                      context.read<IntegrationsCubit>().setStateFilter(
                        IntegrationStateFilter.values.firstWhere(
                          (filter) => filter.wire == value,
                          orElse: () => IntegrationStateFilter.all,
                        ),
                      ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
