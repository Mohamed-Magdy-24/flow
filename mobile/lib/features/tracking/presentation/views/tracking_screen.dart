import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/tracking/domain/repositories/tracking_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/tracking/presentation/cubit/tracking_cubit.dart';

/// Formats a waiting time as days and hours, the same way the web does.

part 'tracking_screen_widgets/tracking_screen_helpers.dart';
part 'tracking_screen_widgets/tracking_screen.dart';
part 'tracking_screen_widgets/tracking_view.dart';
part 'tracking_screen_widgets/tracking_view_function_part.dart';
