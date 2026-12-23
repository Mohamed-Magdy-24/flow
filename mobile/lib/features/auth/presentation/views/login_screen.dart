import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_cubit.dart';

/// Sign-in and sign-up. Holds only the text controllers; every decision lives in [LoginCubit].
class LoginScreen extends StatelessWidget {
  const LoginScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => LoginCubit(context.read<AuthRepository>(), languageCode: context.read<LocaleCubit>().state.code),
        child: const _LoginView(),
      );
}

class _LoginView extends StatefulWidget {
  const _LoginView();
  @override
  State<_LoginView> createState() => _LoginViewState();
}

class _LoginViewState extends State<_LoginView> {
  final _server = TextEditingController();
  final _name = TextEditingController();
  final _position = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  final _code = TextEditingController();

  @override
  void dispose() {
    for (final c in [_server, _name, _position, _email, _password, _confirm, _code]) {
      c.dispose();
    }
    super.dispose();
  }

  void _submit(LoginCubit cubit) => cubit.state.awaitingCode
      ? cubit.submitCode(_code.text)
      : cubit.submit(LoginForm(server: _server.text, email: _email.text, password: _password.text, confirm: _confirm.text, name: _name.text, position: _position.text));

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<LoginCubit>();
    return BlocConsumer<LoginCubit, LoginState>(
      listenWhen: (a, b) => !a.signedIn && b.signedIn,
      listener: (context, state) => context.read<AuthCubit>().signedIn(),
      builder: (context, state) => _form(context, t, cubit, state),
    );
  }

  Widget _form(BuildContext context, Strings t, LoginCubit cubit, LoginState state) {
    // Card padding and logo follow the available width: tight on a small
    // phone so fields keep room, roomier on a tablet.
    final width = MediaQuery.sizeOf(context).width;
    final cardPad = width < 360 ? Tk.s5 : Tk.s8;
    final logoSize = (MediaQuery.sizeOf(context).shortestSide * 0.16).clamp(44.0, 72.0);
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            // Room under the card for the keyboard, so the last fields and
            // the sign-in button can scroll clear of it on a small phone.
            padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, Tk.s4 + MediaQuery.viewInsetsOf(context).bottom),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 416),
              child: PageIn(
                child: FlowCard(
                  padding: EdgeInsets.all(cardPad),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    Center(child: FlowLogo(size: logoSize)),
                    const SizedBox(height: Tk.s3),
                    Text(t(state.awaitingCode ? 'twoFactorTitle' : state.registering ? 'regTitle' : 'title'), textAlign: TextAlign.center, style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.5)),
                    const SizedBox(height: Tk.s3),
                    Text(t(state.awaitingCode ? 'twoFactorHint' : state.registering ? 'regNote' : 'tagline'), textAlign: TextAlign.center, style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
                    const SizedBox(height: Tk.s6),
                    if (state.awaitingCode) ...[
                      FlowField(label: t('twoFactorCode'), controller: _code, keyboard: TextInputType.text, onSubmitted: (_) => _submit(cubit)),
                      const SizedBox(height: Tk.s4),
                    ],
                    if (!state.awaitingCode && !AppConfig.serverIsCompiled) ...[
                      FlowField(label: t('server'), controller: _server, hint: t('serverHint'), keyboard: TextInputType.url),
                      const SizedBox(height: Tk.s4),
                    ],
                    if (!state.awaitingCode && state.registering) ...[
                      FlowField(label: t('fullName'), controller: _name, keyboard: TextInputType.name, rtlAware: true),
                      const SizedBox(height: Tk.s4),
                      FlowPicker(label: t('factory'), placeholder: t('factoryPick'), value: state.factory, options: () => {for (final f in cubit.state.factories) f: f}, onBeforeOpen: () => cubit.loadDepartments(_server.text), onChanged: cubit.pickFactory),
                      const SizedBox(height: Tk.s4),
                      FlowPicker(label: t('department'), placeholder: t('departmentPick'), value: state.departmentId, options: () => {for (final d in cubit.state.factoryDepartments) d.id: d.name(arabic: t.isAr)}, onChanged: cubit.pickDepartment),
                      const SizedBox(height: Tk.s4),
                      FlowField(label: t('position'), controller: _position, rtlAware: true),
                      const SizedBox(height: Tk.s4),
                    ],
                    if (!state.awaitingCode) ...[
                      FlowField(label: t('email'), controller: _email, keyboard: TextInputType.emailAddress),
                      const SizedBox(height: Tk.s4),
                      FlowField(label: t('password'), controller: _password, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), onSubmitted: state.registering ? null : (_) => _submit(cubit)),
                    ],
                    if (!state.awaitingCode && state.registering) ...[
                      const SizedBox(height: Tk.s4),
                      FlowField(label: t('confirmPassword'), controller: _confirm, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), onSubmitted: (_) => _submit(cubit)),
                    ],
                    if (!state.awaitingCode && !state.registering) ...[
                      const SizedBox(height: Tk.s3),
                      InkWell(
                        onTap: () => cubit.setRememberMe(!state.rememberMe),
                        borderRadius: BorderRadius.circular(Tk.rSm),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(vertical: Tk.s1),
                          child: Row(children: [
                            SizedBox(height: 24, width: 24, child: Checkbox(value: state.rememberMe, onChanged: (v) => cubit.setRememberMe(v ?? true))),
                            const SizedBox(width: Tk.s2),
                            Flexible(child: Text(t('rememberMe'), style: flowText(Tk.tSm, color: Palette.muted))),
                          ]),
                        ),
                      ),
                    ],
                    if (state.errorKey != null) Padding(padding: const EdgeInsets.only(top: Tk.s3), child: Text(t(state.errorKey!), style: flowText(Tk.tXs, color: Palette.danger))),
                    const SizedBox(height: Tk.s4),
                    DecoratedBox(
                      decoration: BoxDecoration(borderRadius: BorderRadius.circular(Tk.rMd), boxShadow: state.busy ? null : Palette.shadowPill),
                      child: FilledButton(onPressed: state.busy ? null : () => _submit(cubit), child: state.busy ? FlowLoading(size: 20, ink: Palette.inverseText, accent: Palette.inverseText) : Text(t(state.awaitingCode ? 'twoFactorSubmit' : state.registering ? 'regSubmit' : 'signIn'))),
                    ),
                    const SizedBox(height: Tk.s3),
                    if (state.awaitingCode)
                      Center(child: TextButton(onPressed: cubit.cancelCode, child: Text(t('twoFactorBack'))))
                    else
                      Center(child: TextButton(onPressed: () => cubit.toggleMode(_server.text), child: Text(t(state.registering ? 'haveAccount' : 'newHere')))),
                    Center(child: TextButton(onPressed: context.read<LocaleCubit>().toggle, child: Text(t('language')))),
                  ]),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

