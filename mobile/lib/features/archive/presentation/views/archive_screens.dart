import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flow_mobile/core/router/flow_routes.dart';
import 'package:go_router/go_router.dart';

import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/add_archive_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_item_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_list_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/bulk_archive_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_archive_screen.dart';

/// The archive, read side: search the legacy records the account may see and open one. The server scopes every call to the account's factories.

part 'archive_screens_widgets/archive_screen.dart';
part 'archive_screens_widgets/archive_list_view.dart';
part 'archive_screens_widgets/archive_list_view_state.dart';
part 'archive_screens_widgets/archive_list_view_state_w_part.dart';
part 'archive_screens_widgets/archive_list_view_state__build_impl_part.dart';
part 'archive_screens_widgets/archive_item_screen.dart';
part 'archive_screens_widgets/archive_item_view.dart';
part 'archive_screens_widgets/archive_item_view_w_part.dart';
part 'archive_screens_widgets/archive_item_view__build_impl_part.dart';
part 'archive_screens_widgets/archive_screens_helpers.dart';
part 'archive_screens_widgets/add_sheet.dart';
part 'archive_screens_widgets/add_form.dart';
part 'archive_screens_widgets/add_form_state.dart';
part 'archive_screens_widgets/bulk_sheet.dart';
part 'archive_screens_widgets/bulk_form.dart';
part 'archive_screens_widgets/bulk_form_state.dart';
part 'archive_screens_widgets/archive_item_view__build_impl_part_section1.dart';
part 'archive_screens_widgets/archive_list_view_state__build_impl_part_section1.dart';
part 'archive_screens_widgets/archive_list_view_state__build_impl_part_section2.dart';
