import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';

/// The Navision archive: papers read live from NAV through the reader's own
/// connection (or one shared with them), so NAV decides what the account
/// sees. Nothing is copied into Flow.

part 'navision_archive_screen_widgets/navision_archive_screen.dart';
part 'navision_archive_screen_widgets/navision_archive_screen_state.dart';
part 'navision_archive_screen_widgets/navision_archive_screen_state__load_sources_part.dart';
part 'navision_archive_screen_widgets/navision_archive_screen_state__build_impl_part.dart';
