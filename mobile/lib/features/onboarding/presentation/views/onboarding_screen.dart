import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:go_router/go_router.dart';

import 'dart:math' as math;
import 'dart:ui' show ImageFilter;

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/onboarding/domain/onboarding_steps.dart';
import 'package:flow_mobile/features/onboarding/presentation/cubit/onboarding_cubit.dart';
import 'package:flow_mobile/features/onboarding/presentation/cubit/onboarding_tour_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';

/// Wraps the desk on sign-in: the welcome tour for a first sign-in, the
/// desk itself once `onboardingCompletedAt` is stamped. Loading is the
/// Flow mark alone, no text.

part 'onboarding_screen_widgets/onboarding_gate.dart';
part 'onboarding_screen_widgets/onboarding_tour_screen.dart';
part 'onboarding_screen_widgets/onboarding_tour_screen_state.dart';
part 'onboarding_screen_widgets/onboarding_screen_helpers.dart';
part 'onboarding_screen_widgets/tour_view.dart';
part 'onboarding_screen_widgets/tour_view_state.dart';
part 'onboarding_screen_widgets/tour_view_state__build_impl_part.dart';
part 'onboarding_screen_widgets/aurora.dart';
part 'onboarding_screen_widgets/aurora__build_impl_part.dart';
part 'onboarding_screen_widgets/aurora__blob_part.dart';
part 'onboarding_screen_widgets/glass.dart';
part 'onboarding_screen_widgets/hero.dart';
part 'onboarding_screen_widgets/hero__build_impl_part.dart';
part 'onboarding_screen_widgets/hero__chip_part.dart';
part 'onboarding_screen_widgets/tour_view_state__build_impl_part_section1.dart';
part 'onboarding_screen_widgets/tour_view_state__build_impl_part_section2.dart';
part 'onboarding_screen_widgets/tour_view_state__build_impl_part_section3.dart';
part 'onboarding_screen_widgets/tour_view_state__build_impl_part_section4.dart';
