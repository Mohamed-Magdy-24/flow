import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import '../../data/api_client.dart';
import '../../data/repositories/auth_repository_impl.dart';
import '../../domain/repositories/auth_repository.dart';
import '../../src/screens.dart';
import '../../src/theme.dart';
import '../auth/login_screen.dart';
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
        ],
        child: MultiBlocProvider(
          providers: [
            BlocProvider(create: (_) => LocaleCubit(deviceLanguage ?? WidgetsBinding.instance.platformDispatcher.locale.languageCode)),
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
    final api = context.read<ApiClient>();
    final locale = context.read<LocaleCubit>();
    return MaterialApp(
      title: strings('appName'),
      debugShowCheckedModeBanner: false,
      theme: flowTheme(),
      builder: (context, child) => Directionality(textDirection: strings.isAr ? TextDirection.rtl : TextDirection.ltr, child: child!),
      home: switch (auth) {
        AuthStatus.unknown => const Scaffold(body: Center(child: CircularProgressIndicator())),
        AuthStatus.signedIn => DocumentsScreen(session: Session(api, strings, locale.toggle, () => context.read<AuthCubit>().signedOutExternally())),
        AuthStatus.signedOut => const LoginScreen(),
      },
    );
  }
}
