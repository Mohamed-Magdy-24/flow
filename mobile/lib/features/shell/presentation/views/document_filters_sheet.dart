import 'package:flow_mobile/core/router/flow_pop.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';

/// The document filter sheet: the same set the web list offers — creation days, amount
/// range, creator, current handler, factory — and the saved filters, own and shared.
/// A shared filter can be applied here; only its owner can rename, edit, share or
/// delete it, and the server enforces that whatever this sheet shows.

part 'document_filters_sheet_widgets/document_filters_sheet_helpers.dart';
part 'document_filters_sheet_widgets/filters_sheet.dart';
part 'document_filters_sheet_widgets/filters_sheet_state.dart';
part 'document_filters_sheet_widgets/filters_sheet_state__cubit_part.dart';
part 'document_filters_sheet_widgets/filters_sheet_state__build_impl_part.dart';
part 'document_filters_sheet_widgets/filters_sheet_state__save_current_part.dart';
part 'document_filters_sheet_widgets/filters_sheet_state__share_part.dart';
