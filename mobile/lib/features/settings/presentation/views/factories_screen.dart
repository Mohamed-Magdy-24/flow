import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/factories_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen_widgets/factories_body.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Locations: create and edit them, activate and deactivate. manageSites
/// only. The class keeps its historical name (routes, keys and the API
/// still say site/factory internally); everything a person reads says
/// Location — see renameToLocations.
class FactoriesScreen extends StatelessWidget {
  const FactoriesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final strings = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => FactoriesCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(strings, context),
        body: FactoriesBody(strings: strings),
      ),
    );
  }
}

/// The Locations name for new call sites; same screen.
typedef LocationsScreen = FactoriesScreen;
