import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import '../../data/api_client.dart';
import '../../data/repositories/access_request_repository_impl.dart';
import '../../data/repositories/archive_repository_impl.dart';
import '../../data/repositories/profile_repository_impl.dart';
import '../../domain/repositories/access_request_repository.dart';
import '../../data/repositories/collaboration_repository_impl.dart';
import '../../data/repositories/document_repository_impl.dart';
import '../../domain/repositories/collaboration_repository.dart';
import '../../domain/repositories/document_repository.dart';
import '../../data/repositories/messaging_repository_impl.dart';
import '../../domain/repositories/messaging_repository.dart';
import '../../data/repositories/tracking_repository_impl.dart';
import '../../domain/repositories/tracking_repository.dart';
import '../../data/repositories/home_repository_impl.dart';
import '../../data/repositories/shell_repository_impl.dart';
import '../../domain/repositories/shell_repository.dart';
import '../../domain/repositories/home_repository.dart';
import '../../data/repositories/admin_repository_impl.dart';
import '../../domain/repositories/admin_repository.dart';
import '../../domain/repositories/profile_repository.dart';
import '../common/collaboration_cubit.dart';
import '../../data/repositories/auth_repository_impl.dart';
import '../../domain/repositories/archive_repository.dart';
import '../../domain/repositories/auth_repository.dart';
import '../shell/shell_screen.dart';
import '../../core/theme/theme.dart';
import '../auth/login_screen.dart';
import '../common/notice_cubit.dart';
import 'app_shell.dart';
import 'auth_cubit.dart';
import 'locale_cubit.dart';

/// Builds the repositories and the app-wide cubits once. Everything below reads them with context.read.
class AppProviders extends StatelessWidget {
  const AppProviders({super.key, required this.api, required this.child, this.deviceLanguage});
  final ApiClient api;
  final Widget child;
  final String? deviceLanguage;

  @override
  Widget build(BuildContext context) => MultiRepositoryProvider(
        providers: [
          RepositoryProvider<ApiClient>.value(value: api),
          RepositoryProvider<AuthRepository>(create: (_) => AuthRepositoryImpl(api)),
          RepositoryProvider<ArchiveRepository>(create: (_) => ArchiveRepositoryImpl(api)),
          RepositoryProvider<AccessRequestRepository>(create: (_) => AccessRequestRepositoryImpl(api)),
          RepositoryProvider<ProfileRepository>(create: (_) => ProfileRepositoryImpl(api)),
          RepositoryProvider<CollaborationRepository>(create: (_) => CollaborationRepositoryImpl(api)),
          RepositoryProvider<MessagingRepository>(create: (_) => MessagingRepositoryImpl(api)),
          RepositoryProvider<TrackingRepository>(create: (_) => TrackingRepositoryImpl(api)),
          RepositoryProvider<ShellRepository>(create: (_) => ShellRepositoryImpl(api)),
          RepositoryProvider<HomeRepository>(create: (_) => HomeRepositoryImpl(api)),
          RepositoryProvider<AdminRepository>(create: (_) => AdminRepositoryImpl(api)),
          RepositoryProvider<DocumentRepository>(create: (_) => DocumentRepositoryImpl(api)),
        ],
        child: MultiBlocProvider(
          providers: [
            BlocProvider(create: (_) => LocaleCubit(deviceLanguage ?? WidgetsBinding.instance.platformDispatcher.locale.languageCode)),
            BlocProvider(create: (_) => NoticeCubit()),
            BlocProvider(create: (context) => CollaborationCubit(context.read<CollaborationRepository>(), context.read<NoticeCubit>())),
            BlocProvider(create: (context) => AuthCubit(context.read<AuthRepository>())),
          ],
          child: child,
        ),
      );
}

class FlowApp extends StatelessWidget {
  const FlowApp({super.key, required this.api});
  final ApiClient api;

  @override
  Widget build(BuildContext context) => AppProviders(api: api, child: const _FlowMaterialApp());
}

class _FlowMaterialApp extends StatefulWidget {
  const _FlowMaterialApp();
  @override
  State<_FlowMaterialApp> createState() => _FlowMaterialAppState();
}

class _FlowMaterialAppState extends State<_FlowMaterialApp> {
  @override
  void initState() {
    super.initState();
    context.read<AuthCubit>().restore();
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final auth = context.watch<AuthCubit>().state;
    return MaterialApp(
      title: strings('appName'),
      debugShowCheckedModeBanner: false,
      theme: flowTheme(),
      builder: flowAppBuilder,
      home: switch (auth) {
        AuthStatus.unknown => const Scaffold(body: Center(child: CircularProgressIndicator())),
        AuthStatus.signedIn => const DocumentsScreen(),
        AuthStatus.signedOut => const LoginScreen(),
      },
    );
  }
}
