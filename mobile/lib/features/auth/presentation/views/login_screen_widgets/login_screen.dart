import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen_widgets/login_view.dart';

/// Sign-in and sign-up. Holds only the text controllers; every decision
/// lives in [LoginCubit].
class LoginScreen extends StatelessWidget {
  const LoginScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => LoginCubit(
      context.read<AuthRepository>(),
      languageCode: context.read<LocaleCubit>().state.code,
    ),
    child: const LoginView(),
  );
}
