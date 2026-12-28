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
                child: IntegrationDirectionPicker(
                  strings: strings,
                  direction: direction,
                ),
              ),
              const SizedBox(width: Tk.s3),
              Expanded(
                child: IntegrationStatePicker(
                  strings: strings,
                  stateFilter: stateFilter,
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}

/// Which way the logged calls went.
class IntegrationDirectionPicker extends StatelessWidget {
  const IntegrationDirectionPicker({
    super.key,
    required this.strings,
    required this.direction,
  });

  final Strings strings;
  final IntegrationDirectionFilter direction;

  @override
  Widget build(BuildContext context) {
    return FlowPicker(
      label: strings('integrations.direction'),
      placeholder: strings('common.all'),
      value: direction.wire.isEmpty ? null : direction.wire,
      options: () => [
        FlowPickerOptionDto(value: '', label: strings('common.all')),
        FlowPickerOptionDto(
          value: 'outbound',
          label: strings('integrations.outbound'),
        ),
        FlowPickerOptionDto(
          value: 'inbound',
          label: strings('integrations.inbound'),
        ),
      ],
      onChanged: (value) => context.read<IntegrationsCubit>().setDirection(
        IntegrationDirectionFilter.values.firstWhere(
          (filter) => filter.wire == value,
          orElse: () => IntegrationDirectionFilter.all,
        ),
      ),
    );
  }
}

/// Where the logged calls ended up.
class IntegrationStatePicker extends StatelessWidget {
  const IntegrationStatePicker({
    super.key,
    required this.strings,
    required this.stateFilter,
  });

  final Strings strings;
  final IntegrationStateFilter stateFilter;

  @override
  Widget build(BuildContext context) {
    return FlowPicker(
      label: strings('common.status'),
      placeholder: strings('common.all'),
      value: stateFilter.wire.isEmpty ? null : stateFilter.wire,
      options: () => [
        FlowPickerOptionDto(value: '', label: strings('common.all')),
        FlowPickerOptionDto(
          value: 'pending',
          label: strings('integrations.stateKind.pending'),
        ),
        FlowPickerOptionDto(
          value: 'delivered',
          label: strings('integrations.stateKind.delivered'),
        ),
        FlowPickerOptionDto(
          value: 'failed',
          label: strings('integrations.stateKind.failed'),
        ),
        FlowPickerOptionDto(
          value: 'dead',
          label: strings('integrations.stateKind.dead'),
        ),
      ],
      onChanged: (value) => context.read<IntegrationsCubit>().setStateFilter(
        IntegrationStateFilter.values.firstWhere(
          (filter) => filter.wire == value,
          orElse: () => IntegrationStateFilter.all,
        ),
      ),
    );
  }
}
