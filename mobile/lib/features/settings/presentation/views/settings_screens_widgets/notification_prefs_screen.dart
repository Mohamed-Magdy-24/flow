part of '../settings_screens.dart';

/// Which events land in the notifications list. Every event the system can emit, same list as the web page, saved one tap at a time.
class NotificationPrefsScreen extends StatelessWidget {
  const NotificationPrefsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (context) => NotificationPrefsCubit(
      context.read<ProfileRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: const _NotificationPrefsView(),
  );
}
