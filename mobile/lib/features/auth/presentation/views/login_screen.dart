import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_cubit.dart';

/// Sign-in and sign-up. Holds only the text controllers; every decision lives in [LoginCubit].

part 'login_screen_widgets/login_screen.dart';
part 'login_screen_widgets/login_view.dart';
part 'login_screen_widgets/login_view_state.dart';
part 'login_screen_widgets/login_view_state__submit_part.dart';
part 'login_screen_widgets/login_view_state__form_part.dart';
part 'login_screen_widgets/login_view_state__form_part_section1.dart';
part 'login_screen_widgets/login_view_state__form_part_section2.dart';
part 'login_screen_widgets/login_view_state__form_part_section3.dart';
part 'login_screen_widgets/login_view_state__form_part_section4.dart';
