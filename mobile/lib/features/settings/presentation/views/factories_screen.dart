import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/factories_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Locations: create and edit them, activate and deactivate. manageSites
/// only. The class keeps its historical name (routes, keys and the API
/// still say site/factory internally); everything a person reads says
/// Location — see renameToLocations.

part 'factories_screen_widgets/factories_screen.dart';
part 'factories_screen_widgets/factories_screen_helpers.dart';
part 'factories_screen_widgets/factory_sheet.dart';
part 'factories_screen_widgets/factory_sheet_state.dart';
