part of '../portal_screen.dart';

extension _PortalViewStateParts2Section2 on _PortalViewState {
  Widget _portalViewStateBuildImplPartSection2(
    dynamic isMounted,
    BuildContext context,
    String Function(String) t,
  ) {
    return FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            t('portal.connectTitle'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s3),
          FlowField(
            label: t('portal.username'),
            controller: _username,
            rtlAware: true,
          ),
          FlowField(
            label: t('portal.password'),
            controller: _password,
            obscure: true,
            hint: t('portal.passwordHint'),
          ),
          DropdownButton<String>(
            isExpanded: true,
            value: _environment,
            items: [
              DropdownMenuItem(
                value: 'production',
                child: Text(t('portal.production')),
              ),
              DropdownMenuItem(
                value: 'preproduction',
                child: Text(t('portal.preproduction')),
              ),
            ],
            onChanged: (v) =>
                _updateState(() => _environment = v ?? 'production'),
          ),
          const SizedBox(height: Tk.s3),
          FilledButton(
            onPressed: () async {
              final ok = await context.read<PortalCubit>().connect(
                username: _username.text.trim(),
                password: _password.text,
                environment: _environment,
              );
              if (ok && isMounted) {
                _password.clear();
                _connectionId = null;
                _papersLoaded = false;
              }
            },
            child: Text(t('portal.connect')),
          ),
        ],
      ),
    );
  }
}
