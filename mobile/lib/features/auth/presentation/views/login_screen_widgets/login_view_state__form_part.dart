part of '../login_screen.dart';

extension _LoginViewStateParts2 on _LoginViewState {
  Widget _form(
    BuildContext context,
    Strings t,
    LoginCubit cubit,
    LoginState state,
  ) {
    // Card padding and logo follow the available width: tight on a small
    // phone so fields keep room, roomier on a tablet.
    final width = MediaQuery.sizeOf(context).width;
    final cardPad = width < 360 ? Tk.s5 : Tk.s8;
    final logoSize = (MediaQuery.sizeOf(context).shortestSide * 0.16).clamp(
      44.0,
      72.0,
    );
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            // Room under the card for the keyboard, so the last fields and
            // the sign-in button can scroll clear of it on a small phone.
            padding: EdgeInsets.fromLTRB(
              Tk.s4,
              Tk.s4,
              Tk.s4,
              Tk.s4 + MediaQuery.viewInsetsOf(context).bottom,
            ),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 416),
              child: PageIn(
                child: FlowCard(
                  padding: EdgeInsets.all(cardPad),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Center(child: FlowLogo(size: logoSize)),
                      const SizedBox(height: Tk.s3),
                      _loginViewStateFormPartSection3(state, t),
                      const SizedBox(height: Tk.s3),
                      _loginViewStateFormPartSection4(state, t),
                      const SizedBox(height: Tk.s6),
                      if (state.awaitingCode) ...[
                        FlowField(
                          label: t('twoFactorCode'),
                          controller: _code,
                          keyboard: TextInputType.text,
                          onSubmitted: (_) => _submit(cubit),
                        ),
                        const SizedBox(height: Tk.s4),
                      ],
                      if (!state.awaitingCode &&
                          !AppConfig.serverIsCompiled) ...[
                        FlowField(
                          label: t('server'),
                          controller: _server,
                          hint: t('serverHint'),
                          keyboard: TextInputType.url,
                        ),
                        const SizedBox(height: Tk.s4),
                      ],
                      if (!state.awaitingCode && state.registering) ...[
                        FlowField(
                          label: t('fullName'),
                          controller: _name,
                          keyboard: TextInputType.name,
                          rtlAware: true,
                        ),
                        const SizedBox(height: Tk.s4),
                        FlowPicker(
                          label: t('factory'),
                          placeholder: t('factoryPick'),
                          value: state.factory,
                          options: () => {
                            for (final f in cubit.state.factories) f: f,
                          },
                          onBeforeOpen: () =>
                              cubit.loadDepartments(_server.text),
                          onChanged: cubit.pickFactory,
                        ),
                        const SizedBox(height: Tk.s4),
                        FlowPicker(
                          label: t('department'),
                          placeholder: t('departmentPick'),
                          value: state.departmentId,
                          options: () => {
                            for (final d in cubit.state.factoryDepartments)
                              d.id: d.name(arabic: t.isAr),
                          },
                          onChanged: cubit.pickDepartment,
                        ),
                        const SizedBox(height: Tk.s4),
                        FlowField(
                          label: t('position'),
                          controller: _position,
                          rtlAware: true,
                        ),
                        const SizedBox(height: Tk.s4),
                      ],
                      if (!state.awaitingCode) ...[
                        FlowField(
                          label: t('email'),
                          controller: _email,
                          keyboard: TextInputType.emailAddress,
                        ),
                        const SizedBox(height: Tk.s4),
                        FlowField(
                          label: t('password'),
                          controller: _password,
                          obscure: true,
                          showLabel: t('showPassword'),
                          hideLabel: t('hidePassword'),
                          onSubmitted: state.registering
                              ? null
                              : (_) => _submit(cubit),
                        ),
                      ],
                      if (!state.awaitingCode && state.registering) ...[
                        const SizedBox(height: Tk.s4),
                        FlowField(
                          label: t('confirmPassword'),
                          controller: _confirm,
                          obscure: true,
                          showLabel: t('showPassword'),
                          hideLabel: t('hidePassword'),
                          onSubmitted: (_) => _submit(cubit),
                        ),
                      ],
                      if (!state.awaitingCode && !state.registering) ...[
                        const SizedBox(height: Tk.s3),
                        _loginViewStateFormPartSection1(cubit, state, t),
                      ],
                      if (state.errorKey != null)
                        Padding(
                          padding: const EdgeInsets.only(top: Tk.s3),
                          child: Text(
                            t(state.errorKey!),
                            style: flowText(Tk.tXs, color: Palette.danger),
                          ),
                        ),
                      const SizedBox(height: Tk.s4),
                      _loginViewStateFormPartSection2(cubit, state, t),
                      const SizedBox(height: Tk.s3),
                      if (state.awaitingCode)
                        Center(
                          child: TextButton(
                            onPressed: cubit.cancelCode,
                            child: Text(t('twoFactorBack')),
                          ),
                        )
                      else
                        Center(
                          child: TextButton(
                            onPressed: () => cubit.toggleMode(_server.text),
                            child: Text(
                              t(state.registering ? 'haveAccount' : 'newHere'),
                            ),
                          ),
                        ),
                      Center(
                        child: TextButton(
                          onPressed: context.read<LocaleCubit>().toggle,
                          child: Text(t('language')),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
