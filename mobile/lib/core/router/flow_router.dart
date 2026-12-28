import 'package:flutter/widgets.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';

import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';

import 'flow_route_table.dart';
import 'flow_routes.dart';

/// The app router: the named route table, with signed-out accounts
/// held at home until they sign in.
GoRouter buildFlowRouter({
  required Widget Function(BuildContext, ShellView) home,
  bool guardAuth = true,
}) {
  return GoRouter(
    initialLocation: FlowRoute.home.path,
    redirect: (context, state) {
      final signedOut = context.read<AuthCubit>().state == AuthStatus.signedOut;
      if (guardAuth &&
          signedOut &&
          state.matchedLocation != FlowRoute.home.path) {
        return FlowRoute.home.path;
      }
      return null;
    },
    routes: flowRouteTable(home: home),
  );
}
