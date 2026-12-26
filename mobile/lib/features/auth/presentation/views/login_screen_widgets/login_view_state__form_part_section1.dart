part of '../login_screen.dart';

extension _LoginViewStateParts2Section1 on _LoginViewState {
  Widget _loginViewStateFormPartSection1(
    dynamic cubit,
    dynamic state,
    String Function(String) t,
  ) {
    return InkWell(
      onTap: () => cubit.setRememberMe(!state.rememberMe),
      borderRadius: BorderRadius.circular(Tk.rSm),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Tk.s1),
        child: Row(
          children: [
            SizedBox(
              height: 24,
              width: 24,
              child: Checkbox(
                value: state.rememberMe,
                onChanged: (v) => cubit.setRememberMe(v ?? true),
              ),
            ),
            const SizedBox(width: Tk.s2),
            Flexible(
              child: Text(
                t('rememberMe'),
                style: flowText(Tk.tSm, color: Palette.muted),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
