import 'dart:convert';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';

/// The connections and what crossed them, read on a phone.
///
/// The web's integrations screen links a person's own external account to a factory they reach
/// and can add its source and pull mapping; this one does
/// not pretend to. It shows the state of each connection and the log of every call - what was sent
/// and what came back - and offers the one action that is honest from a phone: replay a call that
/// failed. Anything the web cannot do yet is missing here too, and the screen says so instead of
/// looking finished.

part 'integrations_screen_widgets/integrations_screen.dart';
part 'integrations_screen_widgets/integrations_screen_state.dart';
part 'integrations_screen_widgets/integrations_screen_state__load_part.dart';
part 'integrations_screen_widgets/integrations_screen_state__open_call_part.dart';
part 'integrations_screen_widgets/integrations_screen_state__build_impl_part.dart';
part 'integrations_screen_widgets/integrations_screen_state__build_impl_part_section1.dart';
