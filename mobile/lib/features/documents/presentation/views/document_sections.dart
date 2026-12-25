import 'dart:typed_data';

import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';

/// The server's lists are read defensively: a field the page does not expect is skipped, never a crash.

part 'document_sections_widgets/document_sections_helpers.dart';
part 'document_sections_widgets/fields_section.dart';
part 'document_sections_widgets/status_list_section.dart';
part 'document_sections_widgets/links_section.dart';
part 'document_sections_widgets/timeline_section.dart';
part 'document_sections_widgets/timeline_section_function_part.dart';
part 'document_sections_widgets/timeline_section__build_impl_part.dart';
part 'document_sections_widgets/attachments_section.dart';
part 'document_sections_widgets/detail_row.dart';
part 'document_sections_widgets/section.dart';
