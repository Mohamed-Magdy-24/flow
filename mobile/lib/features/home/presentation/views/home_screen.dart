import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/home/presentation/cubit/home_cubit.dart';

/// Home, as on the web: greeting, the dashboard numbers the account may see, the stage mix, your counts and your recent documents.
/// Every number comes from the same endpoints the web home uses, so the server decides what each account sees.

part 'home_screen_widgets/home_view.dart';
part 'home_screen_widgets/home_body.dart';
part 'home_screen_widgets/home_body_me_part.dart';
part 'home_screen_widgets/home_body__page_part.dart';
part 'home_screen_widgets/kpi.dart';
part 'home_screen_widgets/tile.dart';
part 'home_screen_widgets/line_painter.dart';
part 'home_screen_widgets/home_body__page_part_section1.dart';
part 'home_screen_widgets/home_body__page_part_section2.dart';
part 'home_screen_widgets/home_body__page_part_section3.dart';
part 'home_screen_widgets/home_body__page_part_section4.dart';
part 'home_screen_widgets/home_body__page_part_section5.dart';
part 'home_screen_widgets/home_body__page_part_section6.dart';
part 'home_screen_widgets/home_body__page_part_section7.dart';
