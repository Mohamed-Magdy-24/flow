import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/core/app/app_shell.dart';
import 'package:flow_mobile/core/app/flow_app.dart';
import 'package:flow_mobile/core/router/flow_router.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Wraps a screen in the same providers the app uses, in the given language.
Widget flowTestApp(ApiClient api, Strings s, Widget home, {void Function()? onSignedIn, bool themed = false, bool debugBanner = true, Locale? locale, List<LocalizationsDelegate<dynamic>>? delegates}) => AppProviders(
      api: api,
      deviceLanguage: s.code,
      child: BlocListener<AuthCubit, AuthStatus>(
        listener: (_, state) {
          if (state == AuthStatus.signedIn) onSignedIn?.call();
        },
        child: MaterialApp.router(
          theme: themed ? flowTheme() : null,
          debugShowCheckedModeBanner: debugBanner,
          builder: flowAppBuilder,
          locale: locale,
          localizationsDelegates: delegates,
          supportedLocales: delegates == null ? const <Locale>[Locale('en')] : const <Locale>[Locale('ar'), Locale('en')],
          routerConfig: buildFlowRouter(home: (_) => home, guardAuth: false),
        ),
      ),
    );
