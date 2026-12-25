part of '../settings_screens.dart';

/// Account settings, same sections as the web page: profile, what you can do, password and signed-in devices.
class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => AccountCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const _AccountView(),
  );
}
