part of '../login_screen.dart';

extension _LoginViewStateParts2Section3 on _LoginViewState {
  Widget _loginViewStateFormPartSection3(dynamic state, String Function(String) t) {
    return Text(
      t(
        state.awaitingCode
            ? 'twoFactorTitle'
            : state.registering
            ? 'regTitle'
            : 'title',
      ),
      textAlign: TextAlign.center,
      style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.5),
    );
  }
}
