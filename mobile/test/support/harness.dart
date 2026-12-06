import 'package:flow_mobile/data/api_client.dart';
import 'package:flow_mobile/presentation/app/auth_cubit.dart';
import 'package:flow_mobile/presentation/app/flow_app.dart';
import 'package:flow_mobile/src/strings.dart';
import 'package:flow_mobile/src/theme.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

/// Wraps a screen in the same providers the app uses, in the given language.
Widget flowTestApp(ApiClient api, Strings s, Widget home, {void Function()? onSignedIn, bool themed = false, bool debugBanner = true}) => AppProviders(
      api: api,
      deviceLanguage: s.code,
      child: BlocListener<AuthCubit, AuthStatus>(
        listener: (_, state) {
          if (state == AuthStatus.signedIn) onSignedIn?.call();
        },
        child: MaterialApp(theme: themed ? flowTheme() : null, debugShowCheckedModeBanner: debugBanner, builder: (c, w) => Directionality(textDirection: s.isAr ? TextDirection.rtl : TextDirection.ltr, child: w!), home: home),
      ),
    );
