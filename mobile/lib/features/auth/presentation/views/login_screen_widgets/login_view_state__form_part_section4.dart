part of '../login_screen.dart';

extension _LoginViewStateParts2Section4 on _LoginViewState {
  Widget _loginViewStateFormPartSection4(LoginState state, Strings t) {
    return Text(
      t(
        state.awaitingCode
            ? 'twoFactorHint'
            : state.registering
            ? 'regNote'
            : 'tagline',
      ),
      textAlign: TextAlign.center,
      style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
    );
  }
}
