part of '../login_screen.dart';

extension _LoginViewStateParts1 on _LoginViewState {
  void _submit(LoginCubit cubit) => cubit.state.awaitingCode
      ? cubit.submitCode(_code.text)
      : cubit.submit(
          LoginForm(
            server: _server.text,
            email: _email.text,
            password: _password.text,
            confirm: _confirm.text,
            name: _name.text,
            position: _position.text,
          ),
        );
}
