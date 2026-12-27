import 'package:go_router/go_router.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/presentation/views/guide_targets.dart';

/// Pushes the configure screen behind a Guide topic's target, when the
/// topic has one on this device.
void openGuideTarget(BuildContext context, String? target, PayloadDto me) {
  final screen = guideTargetScreen(target, me);
  if (screen != null) {
    context.pushNamed(FlowRoute.guideTarget.name, extra: screen);
  }
}
