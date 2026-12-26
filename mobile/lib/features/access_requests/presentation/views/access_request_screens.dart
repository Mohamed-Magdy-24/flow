import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/access_requests_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/ask_access_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/request_access_cubit.dart';

/// Access requests, mobile twin of the web feature: anyone asks for roles, factories, document
/// types or capabilities from the account screen; approvers (finance manager, CFO, GM) answer
/// from their inbox with approve-as-asked, edit-and-approve, or reject with a note.

part 'access_request_screens_widgets/access_request_screens_helpers.dart';
part 'access_request_screens_widgets/request_access_card.dart';
part 'access_request_screens_widgets/request_access_view.dart';
part 'access_request_screens_widgets/status_badge.dart';
part 'access_request_screens_widgets/ask_sheet.dart';
part 'access_request_screens_widgets/ask_form.dart';
part 'access_request_screens_widgets/ask_form_state.dart';
part 'access_request_screens_widgets/access_requests_screen.dart';
part 'access_request_screens_widgets/access_requests_view.dart';
part 'access_request_screens_widgets/access_requests_view_state.dart';
part 'access_request_screens_widgets/access_requests_view_state_t_part.dart';
part 'access_request_screens_widgets/access_requests_view_state__pending_card_part.dart';
part 'access_request_screens_widgets/edit_grant_sheet.dart';
part 'access_request_screens_widgets/edit_grant_sheet_state.dart';
