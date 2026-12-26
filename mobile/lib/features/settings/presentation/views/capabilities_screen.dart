import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Per-user allow/deny on top of position roles, global or limited to one factory. Same model as the web dialog: default follows the roles, then the global override.

part 'capabilities_screen_widgets/capabilities_screen.dart';
part 'capabilities_screen_widgets/capabilities_screen__area_icon_part.dart';
part 'capabilities_screen_widgets/capabilities_screen__build_impl_part.dart';
part 'capabilities_screen_widgets/capabilities_screen__build_impl_part_section1.dart';
part 'capabilities_screen_widgets/capabilities_screen__build_impl_part_section2.dart';
