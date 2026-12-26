import '../../../../core/l10n/strings.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';

import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';
import 'package:flow_mobile/features/portal/presentation/cubit/portal_cubit.dart';

/// The Portal: sign in with a Tax Portal user, read that company's papers,
/// and control a paper — accept, reject or cancel — from inside Flow through
/// that same sign-in. The password is sealed on the server; opening a paper
/// downloads its PDF through Flow, audit-logged. Until the first live
/// sign-in the screen says it is built against a stand-in portal.

part 'portal_screen_widgets/portal_screen.dart';
part 'portal_screen_widgets/portal_view.dart';
part 'portal_screen_widgets/portal_view_state.dart';
part 'portal_screen_widgets/portal_view_state__load_papers_part.dart';
part 'portal_screen_widgets/portal_view_state__build_impl_part.dart';
part 'portal_screen_widgets/portal_view_state__build_impl_part_section1.dart';
part 'portal_screen_widgets/portal_view_state__build_impl_part_section2.dart';
