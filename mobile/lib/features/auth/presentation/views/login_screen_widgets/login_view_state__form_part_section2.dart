part of '../login_screen.dart';

extension _LoginViewStateParts2Section2 on _LoginViewState {
  Widget _loginViewStateFormPartSection2(
    dynamic cubit,
    dynamic state,
    String Function(String) t,
  ) {
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(Tk.rMd),
        boxShadow: state.busy ? null : Palette.shadowPill,
      ),
      child: FilledButton(
        onPressed: state.busy ? null : () => _submit(cubit),
        child: state.busy
            ? FlowLoading(
                size: 20,
                ink: Palette.inverseText,
                accent: Palette.inverseText,
              )
            : Text(
                t(
                  state.awaitingCode
                      ? 'twoFactorSubmit'
                      : state.registering
                      ? 'regSubmit'
                      : 'signIn',
                ),
              ),
      ),
    );
  }
}
