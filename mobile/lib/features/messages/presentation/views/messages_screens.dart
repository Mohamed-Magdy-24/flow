import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:go_router/go_router.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/contacts_cubit.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/thread_cubit.dart';

/// One conversation row, as the web inbox shows it: the other person, the last message, an unread count.

part 'messages_screens_widgets/conversation_card.dart';
part 'messages_screens_widgets/messages_screens_helpers.dart';
part 'messages_screens_widgets/contact_sheet.dart';
part 'messages_screens_widgets/contact_sheet_state.dart';
part 'messages_screens_widgets/thread_screen.dart';
part 'messages_screens_widgets/thread_view.dart';
part 'messages_screens_widgets/thread_view_state.dart';
