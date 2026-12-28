import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';

import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';

/// Whether somebody is signed in. [unknown] only lasts while the saved session is being tried.
enum AuthStatus { unknown, signedOut, signedIn }

class AuthCubit extends Cubit<AuthStatus> {
  AuthCubit(this._auth) : super(AuthStatus.unknown);
  final AuthRepository _auth;

  /// Tries the saved session. Any failure leaves the user at the sign-in screen.
  Future<void> restore() async {
    try {
      final restored = await _auth.restore();
      // The app can be torn down while the saved session is being tried.
      if (isClosed) return;
      emit(restored ? AuthStatus.signedIn : AuthStatus.signedOut);
    } catch (e, st) {
      FlowErrorLog.swallowed('auth:restore', e, st);
      if (isClosed) return;
      emit(AuthStatus.signedOut);
    }
  }

  void signedIn() => emit(AuthStatus.signedIn);

  /// The screen already signed out on the server; only the state changes.
  void signedOutExternally() => emit(AuthStatus.signedOut);

  Future<void> signOut() async {
    await _auth.signOut();
    if (isClosed) return;
    emit(AuthStatus.signedOut);
  }
}
