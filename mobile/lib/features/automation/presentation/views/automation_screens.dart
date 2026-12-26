import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:go_router/go_router.dart';

import 'dart:convert';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/automation/domain/automation_text.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/automation/presentation/cubit/automation_cubits.dart';

/// Automations on the phone, and the line the phone holds: it reads. A workflow is built, edited,
/// published, cancelled and replayed on the web, and every screen here says so instead of offering a
/// control that would only work on a desk.

part 'automation_screens_widgets/automation_screens_helpers.dart';
part 'automation_screens_widgets/automation_workflows_screen.dart';
part 'automation_screens_widgets/workflows_view.dart';
part 'automation_screens_widgets/workflow_card.dart';
part 'automation_screens_widgets/automation_runs_screen.dart';
part 'automation_screens_widgets/runs_view.dart';
part 'automation_screens_widgets/run_card.dart';
part 'automation_screens_widgets/automation_run_screen.dart';
part 'automation_screens_widgets/run_view.dart';
part 'automation_screens_widgets/meta_card.dart';
part 'automation_screens_widgets/event_card.dart';
part 'automation_screens_widgets/automation_screens_helpers_2.dart';
part 'automation_screens_widgets/steps.dart';
part 'automation_screens_widgets/step_card.dart';
