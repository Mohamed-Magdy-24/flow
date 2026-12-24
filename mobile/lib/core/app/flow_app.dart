import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/access_requests/data/repositories/access_request_repository_impl.dart';
import 'package:flow_mobile/features/automation/data/repositories/automation_repository_impl.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/insight/data/repositories/insight_repository_impl.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/archive/data/repositories/archive_repository_impl.dart';
import 'package:flow_mobile/features/settings/data/repositories/profile_repository_impl.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/settings/data/repositories/collaboration_repository_impl.dart';
import 'package:flow_mobile/features/documents/data/repositories/document_repository_impl.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/messages/data/repositories/messaging_repository_impl.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/tracking/data/repositories/tracking_repository_impl.dart';
import 'package:flow_mobile/features/tracking/domain/repositories/tracking_repository.dart';
import 'package:flow_mobile/features/home/data/repositories/home_repository_impl.dart';
import 'package:flow_mobile/features/shell/data/repositories/shell_repository_impl.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_repository_impl.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/collaboration_cubit.dart';
import 'package:flow_mobile/features/auth/data/repositories/auth_repository_impl.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/portal/data/repositories/portal_repository_impl.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/app_localizations.dart';
import 'package:flow_mobile/core/l10n/delegates.dart';
import 'package:flow_mobile/core/app/app_shell.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/push/push_service.dart';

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
          BlocProvider<ThemeCubit>(create: (_) => ThemeCubit()),
          RepositoryProvider<AuthRepository>(create: (_) => AuthRepositoryImpl(api)),
          RepositoryProvider<ArchiveRepository>(create: (_) => ArchiveRepositoryImpl(api)),
          RepositoryProvider<PortalRepository>(create: (_) => PortalRepositoryImpl(api)),
          RepositoryProvider<AccessRequestRepository>(create: (_) => AccessRequestRepositoryImpl(api)),
          RepositoryProvider<AutomationRepository>(create: (_) => AutomationRepositoryImpl(api)),
          RepositoryProvider<InsightRepository>(create: (_) => InsightRepositoryImpl(api)),
          RepositoryProvider<ProfileRepository>(create: (_) => ProfileRepositoryImpl(api)),
          RepositoryProvider<CollaborationRepository>(create: (_) => CollaborationRepositoryImpl(api)),
          RepositoryProvider<MessagingRepository>(create: (_) => MessagingRepositoryImpl(api)),
          RepositoryProvider<TrackingRepository>(create: (_) => TrackingRepositoryImpl(api)),
          RepositoryProvider<ShellRepository>(create: (_) => ShellRepositoryImpl(api)),
          RepositoryProvider<HomeRepository>(create: (_) => HomeRepositoryImpl(api)),
          RepositoryProvider<AdminRepository>(create: (_) => AdminRepositoryImpl(api)),
          RepositoryProvider<DocumentRepository>(create: (_) => DocumentRepositoryImpl(api)),
          RepositoryProvider<PushService>(create: (_) => PushService(api)),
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
  bool _asked = false;

  /// The language push was last synced for in this sign-in, so a language
  /// change re-registers the token with the new locale and a new sign-in
  /// syncs again. Null while signed out.
  String? _pushLocale;

  @override
  void initState() {
    super.initState();
    context.read<AuthCubit>().restore();
  }

  /// The appearance belongs to the account, so it is read once the account is known and applied to
  /// every screen through the palette. A failed read leaves the default in place rather than blocking.
  void _followAccount() {
    final api = context.read<ApiClient>();
    final themes = context.read<ThemeCubit>();
    api.getMap(ApiPaths.me).then((me) {
      if (!mounted) return;
      themes.apply(me['theme'] as String?, me['accent'] as String?);
    }).catchError((Object e, StackTrace st) {
      // Non-blocking by design (the default theme stays), and no notice:
      // the person did not ask for this read. Logged so a broken /me or a
      // malformed theme value leaves a trace instead of vanishing.
      FlowErrorLog.swallowed('flowApp:followAccount', e, st);
    });
  }

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final auth = context.watch<AuthCubit>().state;
    context.watch<ThemeCubit>();
    if (auth == AuthStatus.signedIn && !_asked) {
      _asked = true;
      WidgetsBinding.instance.addPostFrameCallback((_) => _followAccount());
    }
    // Outside-app push: a device that opted in re-registers its token for
    // this account (and language) after sign-in. Never prompts, never
    // blocks; a device that never opted in registers nothing.
    if (auth == AuthStatus.signedIn && _pushLocale != strings.code) {
      _pushLocale = strings.code;
      final push = context.read<PushService>();
      final locale = strings.code;
      WidgetsBinding.instance.addPostFrameCallback((_) => push.syncAfterLogin(locale));
    }
    if (auth == AuthStatus.signedOut) _pushLocale = null;
    return MaterialApp(
      title: strings('appName'),
      // Arabic is mounted as plain `ar`: the product uses one numeral system in both languages, so the
      // country subtag that carries Arabic-Indic digits is deliberately not set.
      locale: strings.isAr ? const Locale('ar') : Locale(strings.code),
      supportedLocales: AppLocalizations.supportedLocales,
      localeListResolutionCallback: (locales, supported) =>
          locales != null && locales.isNotEmpty ? locales.first : const Locale('en'),
      localizationsDelegates: appLocalizationsDelegates,
      debugShowCheckedModeBanner: false,
      theme: flowTheme(),
      builder: flowAppBuilder,
      home: switch (auth) {
        AuthStatus.unknown => Scaffold(body: SafeArea(child: Center(child: Padding(padding: const EdgeInsets.all(Tk.s4), child: FlowLoading(size: flowScreenMarkSize(context)))))),
        // A first sign-in meets the welcome tour before the desk; the gate
        // reads me.onboardingCompletedAt and steps aside once it is stamped.
        AuthStatus.signedIn => const OnboardingGate(child: DocumentsScreen()),
        AuthStatus.signedOut => const LoginScreen(),
      },
    );
  }
}
