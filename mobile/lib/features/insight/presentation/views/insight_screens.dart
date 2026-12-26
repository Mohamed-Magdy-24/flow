import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';

/// The two figures a person wants in their hand before they decide: what is left in a budget, and
/// where the work is piling up. Both are read here and set on the web, and each screen says so.

part 'insight_screens_widgets/insight_screens_helpers.dart';
part 'insight_screens_widgets/budgets_screen.dart';
part 'insight_screens_widgets/budgets_view.dart';
part 'insight_screens_widgets/budget_card.dart';
part 'insight_screens_widgets/departments_screen.dart';
part 'insight_screens_widgets/departments_view.dart';
