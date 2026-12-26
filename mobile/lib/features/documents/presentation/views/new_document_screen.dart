import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/router/flow_pop.dart';

import 'dart:async';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/numerals.dart';
import 'package:flow_mobile/features/documents/data/draft_autosave_store.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';

/// New document form. The types, factories and fields all come from the server, so the same permissions and factory rules apply as on the web.

part 'new_document_screen_widgets/new_document_screen.dart';
part 'new_document_screen_widgets/new_document_form.dart';
part 'new_document_screen_widgets/new_document_form_state.dart';
part 'new_document_screen_widgets/new_document_form_state_t_part.dart';
part 'new_document_screen_widgets/new_document_form_state__type_name_part.dart';
part 'new_document_screen_widgets/new_document_form_state__save_part.dart';
part 'new_document_screen_widgets/new_document_form_state__page_part.dart';
part 'new_document_screen_widgets/date_field.dart';
part 'new_document_screen_widgets/date_field_state.dart';
part 'new_document_screen_widgets/new_document_form_state__page_part_section1.dart';
part 'new_document_screen_widgets/new_document_form_state__page_part_section2.dart';
part 'new_document_screen_widgets/new_document_form_state__page_part_section3.dart';
part 'new_document_screen_widgets/new_document_form_state__page_part_section4.dart';
part 'new_document_screen_widgets/new_document_form_state__page_part_section5.dart';
