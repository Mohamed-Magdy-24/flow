import 'package:flow_mobile/core/domain/payload_dto.dart';

import '../../../../core/domain/site_dto.dart';

import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:go_router/go_router.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/portal/presentation/views/portal_screen.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_screen.dart';
import 'package:flow_mobile/features/home/presentation/views/home_screen.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/presentation/views/messages_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/integrations_screen.dart';
import 'package:flow_mobile/features/settings/presentation/views/factories_screen.dart';
import 'package:flow_mobile/features/automation/presentation/views/automation_screens.dart';
import 'package:flow_mobile/features/insight/presentation/views/insight_screens.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet.dart';
import 'package:flow_mobile/features/shell/presentation/widgets/shell_widgets.dart';
import 'package:flow_mobile/features/push/push_service.dart';

/// The app shell, same structure as the web phone shell: topbar with menu, bell and language, a drawer with the desk and support groups, a user box and sign-out.

part 'shell_screen_widgets/documents_screen.dart';
part 'shell_screen_widgets/shell_view.dart';
part 'shell_screen_widgets/shell_view_state.dart';
part 'shell_screen_widgets/shell_view_state__open_push_target_part.dart';
part 'shell_screen_widgets/shell_view_state__page_part.dart';
part 'shell_screen_widgets/shell_view_state__open_doc_part.dart';
part 'shell_screen_widgets/shell_view_state__drawer_part.dart';
part 'shell_screen_widgets/shell_view_state__drawer_part_section4.dart';
part 'shell_screen_widgets/shell_view_state__drawer_part_section5.dart';
part 'shell_screen_widgets/shell_view_state__drawer_part_section6.dart';
part 'shell_screen_widgets/shell_view_state__drawer_part_section1.dart';
part 'shell_screen_widgets/shell_view_state__drawer_part_section2.dart';
part 'shell_screen_widgets/shell_view_state__page_part_section1.dart';
part 'shell_screen_widgets/shell_view_state__page_part_section2.dart';
part 'shell_screen_widgets/shell_view_state__page_part_section3.dart';
part 'shell_screen_widgets/shell_view_state__page_part_section4.dart';
part 'shell_screen_widgets/shell_view_state__drawer_part_section3.dart';
part 'shell_screen_widgets/shell_view_state__page_part_section5.dart';
part 'shell_screen_widgets/shell_view_state__page_part_section6.dart';
