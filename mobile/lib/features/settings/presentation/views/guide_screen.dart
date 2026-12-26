import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen.dart';
import 'package:flow_mobile/features/settings/domain/guide_entries.dart';
import 'package:flow_mobile/features/settings/domain/guide_progress.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/guide_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';

/// Settings → Guide: everything the logged-in account's roles can do,
/// A–Z, each configurable topic with a button to its screen. A newly
/// granted role or capability is named at the top, and the role tutorial
/// below it walks the person through their powers step by step.

part 'guide_screen_widgets/guide_screen.dart';
part 'guide_screen_widgets/guide_view.dart';
part 'guide_screen_widgets/guide_view__open_part.dart';
part 'guide_screen_widgets/guide_view__build_impl_part.dart';
part 'guide_screen_widgets/guide_view__new_grants_card_part.dart';
part 'guide_screen_widgets/guide_view__tutorial_card_part.dart';
part 'guide_screen_widgets/guide_view__step_row_part.dart';
