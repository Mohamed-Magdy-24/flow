part of '../login_screen.dart';

class LoginScreen extends StatelessWidget {
  const LoginScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => LoginCubit(
      context.read<AuthRepository>(),
      languageCode: context.read<LocaleCubit>().state.code,
    ),
    child: const _LoginView(),
  );
}
