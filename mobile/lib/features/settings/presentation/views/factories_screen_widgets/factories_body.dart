import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/factories_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/location_dto.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen_widgets/factory_sheet.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen_widgets/location_card.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// The locations list: title, the new-location button, and one card per
/// location, each opening the edit sheet.
class FactoriesBody extends StatelessWidget {
  const FactoriesBody({super.key, required this.strings});

  final Strings strings;

  Future<void> _openSheet(BuildContext context, LocationDto? site) async {
    final cubit = context.read<FactoriesCubit>();
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => FactorySheet(site: site, cubit: cubit),
    );
    if (ok == true) cubit.reload();
  }

  @override
  Widget build(BuildContext context) {
    return BlocSelector<
      FactoriesCubit,
      ResourceState<List<PayloadDto>>,
      ResourceState<List<PayloadDto>>
    >(
      selector: (state) => state,
      builder: (context, state) {
        final locations = state is ResourceLoaded<List<PayloadDto>>
            ? LocationDto.listFromPayloads(state.data)
            : const <LocationDto>[];
        return ListView(
          padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
          children: [
            adminPageTitle(
              strings,
              strings('settings.factoriesTitle'),
              strings('settings.factoriesSubtitle'),
            ),
            const SizedBox(height: Tk.s4),
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: FilledButton(
                onPressed: () => _openSheet(context, null),
                child: Text(strings('settings.newFactory')),
              ),
            ),
            const SizedBox(height: Tk.s4),
            if (state is ResourceLoading<List<PayloadDto>>)
              FlowLoadingView(size: 64, inCard: true)
            else if (state is ResourceFailed<List<PayloadDto>>)
              FlowFailed(
                message: failureText(strings, state.failure),
                onRetry: () => context.read<FactoriesCubit>().reload(),
                retryLabel: strings('retry'),
              ),
            for (final location in locations)
              LocationCard(
                strings: strings,
                location: location,
                onTap: () => _openSheet(context, location),
              ),
          ],
        );
      },
    );
  }
}
