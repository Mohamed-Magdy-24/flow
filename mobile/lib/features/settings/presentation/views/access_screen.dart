import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/access_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Account access: give each account the document types, factories and department it needs. admin.access only.

part 'access_screen_widgets/access_screen.dart';
part 'access_screen_widgets/access_sheet.dart';
part 'access_screen_widgets/access_sheet_state.dart';
