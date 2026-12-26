import '../router/flow_router.dart';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/app/app_shell.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/l10n/app_localizations.dart';
import 'package:flow_mobile/core/l10n/delegates.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen.dart';
import 'package:flow_mobile/features/shell/presentation/views/shell_screen.dart';
import 'package:flow_mobile/features/onboarding/presentation/views/onboarding_screen.dart';
import 'package:flow_mobile/features/push/push_service.dart';

class FlowMaterialApp extends StatefulWidget {
  const FlowMaterialApp({super.key, this.deviceLanguage});
  final String? deviceLanguage;

  @override
  State<FlowMaterialApp> createState() => FlowMaterialAppState();
}

class FlowMaterialAppState extends State<FlowMaterialApp> {
  late final _router = buildFlowRouter(
    home: (ctx) =>
        _homeFor(ctx.watch<AuthCubit>().state, ctx.watch<LocaleCubit>().state),
  );
  bool _asked = false;
  String? _pushLocale;

  @override
  void initState() {
    super.initState();
    context.read<AuthCubit>().restore();
  }

  void _followAccount() {
    final api = context.read<ApiClient>();
    final themes = context.read<ThemeCubit>();
    api
        .getMap(ApiPaths.me)
        .then((me) {
          if (!mounted) return;
          themes.apply(me['theme'] as String?, me['accent'] as String?);
        })
        .catchError((Object e, StackTrace st) {
          FlowErrorLog.swallowed('flowApp:followAccount', e, st);
        });
  }

  Widget _homeFor(AuthStatus auth, Strings strings) => switch (auth) {
    AuthStatus.unknown => Scaffold(
      body: SafeArea(
        child: Center(
          child: Padding(
            padding: const EdgeInsets.all(Tk.s4),
            child: FlowLoading(size: flowScreenMarkSize(context)),
          ),
        ),
      ),
    ),
    AuthStatus.signedIn => const OnboardingGate(child: DocumentsScreen()),
    AuthStatus.signedOut => const LoginScreen(),
  };

  void _syncSignedIn(AuthStatus auth, Strings strings) {
    if (auth == AuthStatus.signedIn && !_asked) {
      _asked = true;
      WidgetsBinding.instance.addPostFrameCallback((_) => _followAccount());
    }
    if (auth == AuthStatus.signedIn && _pushLocale != strings.code) {
      _pushLocale = strings.code;
      final push = context.read<PushService>();
      WidgetsBinding.instance.addPostFrameCallback(
        (_) => push.syncAfterLogin(strings.code),
      );
    }
    if (auth == AuthStatus.signedOut) _pushLocale = null;
  }

  Widget _materialApp(Strings strings, AuthStatus auth) => MaterialApp.router(
    title: strings('appName'),
    locale: strings.isAr ? const Locale('ar') : Locale(strings.code),
    supportedLocales: AppLocalizations.supportedLocales,
    localeListResolutionCallback: (locales, supported) =>
        locales != null && locales.isNotEmpty
        ? locales.first
        : const Locale('en'),
    localizationsDelegates: appLocalizationsDelegates,
    debugShowCheckedModeBanner: false,
    theme: flowTheme(),
    builder: flowAppBuilder,
    routerConfig: _router,
  );

  @override
  Widget build(BuildContext context) {
    final strings = context.watch<LocaleCubit>().state;
    final auth = context.watch<AuthCubit>().state;
    context.watch<ThemeCubit>();
    _syncSignedIn(auth, strings);
    return _materialApp(strings, auth);
  }
}
