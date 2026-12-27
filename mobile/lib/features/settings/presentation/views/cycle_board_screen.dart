import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/cycle_versions_panel.dart';

/// The type's cycle, read on a phone.
///
/// The web draws it as a board that is dragged and wired with a mouse; a thumb cannot honestly do
/// that, so the phone reads the same board instead: every stage in order, what it decides, whether
/// it needs a signature, where a return goes, and - the part a person actually asks about - each
/// branch with its condition and the stage each side leads to. Cycle version history, publish and rollback are available here for mobile parity; board drawing stays on the web and the
/// screen says so rather than offering a broken editor.

part 'cycle_board_screen_widgets/cycle_board_screen.dart';
part 'cycle_board_screen_widgets/cycle_board_screen_state.dart';
part 'cycle_board_screen_widgets/cycle_board_screen_state__load_part.dart';
part 'cycle_board_screen_widgets/cycle_board_screen_state__stage_part.dart';
