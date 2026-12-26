import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Users: create people, edit their roles and factories. admin.userRoles only.
/// Administrator-grant-only roles are offered only to an account holding users.delete,
/// the same catalogue-flag rule the web applies — never a hardcoded role list, so a
/// role flagged in settings is hidden here without an app release.

part 'users_screen_widgets/users_screen.dart';
part 'users_screen_widgets/users_screen__account_part.dart';
part 'users_screen_widgets/users_screen__build_impl_part.dart';
part 'users_screen_widgets/roles_sheet.dart';
part 'users_screen_widgets/roles_sheet_state.dart';
part 'users_screen_widgets/user_sites_sheet.dart';
part 'users_screen_widgets/user_sites_sheet_state.dart';
part 'users_screen_widgets/user_create_sheet.dart';
part 'users_screen_widgets/user_create_sheet_state.dart';
part 'users_screen_widgets/users_screen__build_impl_part_section1.dart';
