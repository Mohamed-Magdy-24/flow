import '../../../../core/widgets/flow_state_views.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';

import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/views/document_sections.dart';
import 'package:flow_mobile/features/documents/presentation/views/cycle_graph.dart';
import 'package:flow_mobile/core/utils/signature_image.dart';
import 'package:flow_mobile/core/widgets/signature_pad.dart';
import 'package:file_picker/file_picker.dart' as fp;

/// One document: status, where it is now, custody (tracking accounts only) and the actions the server allows.
/// Where the paper is on its own cycle, drawn as the same strip the list cards carry.

part 'document_screen_widgets/header_strip.dart';
part 'document_screen_widgets/document_screen.dart';
part 'document_screen_widgets/document_view.dart';
part 'document_screen_widgets/document_view__cubit_part.dart';
part 'document_screen_widgets/document_view__return_part.dart';
part 'document_screen_widgets/document_view__upload_attachment_part.dart';
part 'document_screen_widgets/document_view__transfer_part.dart';
part 'document_screen_widgets/document_view__build_impl_part.dart';
part 'document_screen_widgets/row.dart';
part 'document_screen_widgets/section.dart';
part 'document_screen_widgets/document_view__build_impl_part_section1.dart';
part 'document_screen_widgets/document_view__build_impl_part_section2.dart';
part 'document_screen_widgets/document_view__build_impl_part_section3.dart';
part 'document_screen_widgets/document_view__build_impl_part_section4.dart';
part 'document_screen_widgets/document_view__build_impl_part_section5.dart';
part 'document_screen_widgets/document_view__build_impl_part_section6.dart';
