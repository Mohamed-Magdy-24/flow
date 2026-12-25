import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/widgets/signature_pad.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/signature_cubit.dart';

/// My signatures, on the account page like the web card: every signature
/// kept on the account, the active one marked, and a new one drawn or
/// taken from a photo. A photo is only ever a way in — what is previewed,
/// saved and shown afterwards is the extracted signature alone.

part 'signature_section_widgets/signature_section.dart';
part 'signature_section_widgets/signature_view.dart';
part 'signature_section_widgets/signature_view_state.dart';
part 'signature_section_widgets/signature_view_state_t_part.dart';
part 'signature_section_widgets/signature_view_state__row_part.dart';
part 'signature_section_widgets/signature_view_state__build_impl_part.dart';
