part of '../settings_screens.dart';

extension _AccountViewStateParts2 on _AccountViewState {
  Widget _page(BuildContext context, AccountState state) {
    final me = state.me;
    final cubit = context.read<AccountCubit>();
    final sessions = state.sessions;
    final avatar = state.avatar;
    final photoBusy = state.photoBusy;
    return Scaffold(
      appBar: _backBar(t, context),
      body: me == null
          ? Center(
              child: state.failure == null
                  ? const FlowLoading(size: 64)
                  : Text(
                      t(state.failure!.messageKey),
                      style: flowText(Tk.tSm, color: Palette.muted),
                    ),
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                Text(
                  t('account.title'),
                  style: flowText(
                    Tk.tDisplay,
                    w: FontWeight.w600,
                    height: 1.15,
                    letter: -0.68,
                  ),
                ),
                const SizedBox(height: Tk.s4),
                _accountViewStatePagePartSection2(
                  avatar,
                  cubit,
                  me,
                  photoBusy,
                  state,
                  t,
                ),
                const SizedBox(height: Tk.s3),
                const SignatureSection(),
                const SizedBox(height: Tk.s3),
                _accountViewStatePagePartSection3(me, t),
                const SizedBox(height: Tk.s3),
                RequestAccessCard(me: me),
                const SizedBox(height: Tk.s3),
                FlowCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        t('account.security'),
                        style: flowText(Tk.tMd, w: FontWeight.w600),
                      ),
                      const SizedBox(height: Tk.s1),
                      Text(
                        t('account.securityHint'),
                        style: flowText(Tk.tXs, color: Palette.muted),
                      ),
                      const SizedBox(height: Tk.s3),
                      FlowField(
                        label: t('account.currentPassword'),
                        controller: _cur,
                        obscure: true,
                        showLabel: t('showPassword'),
                        hideLabel: t('hidePassword'),
                        onChanged: (_) => _updateState(() {}),
                      ),
                      const SizedBox(height: Tk.s3),
                      FlowField(
                        label: t('account.newPassword'),
                        controller: _new,
                        obscure: true,
                        showLabel: t('showPassword'),
                        hideLabel: t('hidePassword'),
                        hint: t('account.passwordHint'),
                        onChanged: (_) => _updateState(() {}),
                      ),
                      const SizedBox(height: Tk.s3),
                      FlowField(
                        label: t('account.confirmPassword'),
                        controller: _conf,
                        obscure: true,
                        showLabel: t('showPassword'),
                        hideLabel: t('hidePassword'),
                        onChanged: (_) => _updateState(() {}),
                      ),
                      if (_conf.text.isNotEmpty && _conf.text != _new.text)
                        Padding(
                          padding: const EdgeInsets.only(top: Tk.s2),
                          child: Text(
                            t('account.passwordMismatch'),
                            style: flowText(Tk.tXs, color: Palette.danger),
                          ),
                        ),
                      const SizedBox(height: Tk.s4),
                      Align(
                        alignment: AlignmentDirectional.centerStart,
                        child: FilledButton(
                          onPressed: _canChange && !state.changing
                              ? _changePassword
                              : null,
                          child: Text(t('account.changePassword')),
                        ),
                      ),
                      _label(t('account.sessions')),
                      Text(
                        t('account.sessionsHint'),
                        style: flowText(Tk.tXs, color: Palette.muted),
                      ),
                      const SizedBox(height: Tk.s2),
                      for (final s in sessions)
                        Padding(
                          padding: const EdgeInsets.only(top: Tk.s2),
                          child: Row(
                            children: [
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      s.boolean('current') == true
                                          ? t('account.thisDevice')
                                          : t('account.sessions'),
                                      style: flowText(
                                        Tk.tSm,
                                        w: FontWeight.w500,
                                      ),
                                    ),
                                    Text(
                                      '${t('account.startedAt')}: ${_when(s.string('startedAt'))}',
                                      style: flowText(
                                        Tk.tXs,
                                        color: Palette.muted,
                                      ),
                                    ),
                                    Text(
                                      '${t('account.lastActive')}: ${_when(s.string('lastActiveAt'))}',
                                      style: flowText(
                                        Tk.tXs,
                                        color: Palette.muted,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              if (s.value('current') != true)
                                TextButton(
                                  onPressed: () =>
                                      cubit.endSession('${s.value('id')}'),
                                  child: Text(t('account.endSession')),
                                ),
                            ],
                          ),
                        ),
                      if (sessions.where((s) => s.value('current') != true).isEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: Tk.s2),
                          child: Text(
                            t('account.noOtherSessions'),
                            style: flowText(Tk.tXs, color: Palette.muted),
                          ),
                        )
                      else
                        Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: TextButton(
                            onPressed: () => cubit.endSession(null),
                            child: Text(t('account.endOthers')),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ),
    );
  }
}
