import 'package:flow_mobile/core/router/flow_pop.dart';

import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';

/// The Navision modules mirror: published record sets this person may open
/// through their own NAV sign-in, read live and written straight back. Only
/// permitted modules appear; NAV decides what the signed-in NAV user may
/// change. No NAV push exists, so the screen re-reads every few seconds.

part 'navision_modules_screen_widgets/navision_modules_screen.dart';
part 'navision_modules_screen_widgets/navision_modules_screen_state.dart';
part 'navision_modules_screen_widgets/navision_modules_screen_state__load_modules_part.dart';
part 'navision_modules_screen_widgets/navision_modules_screen_state__edit_part.dart';
part 'navision_modules_screen_widgets/navision_modules_screen_state__build_impl_part.dart';
