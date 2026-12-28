import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/productivity/biometric_gate.dart';
import 'package:flow_mobile/features/productivity/biometric_lock_cubits.dart';

/// Cold-start gate (#37): when the lock is on and a biometric is enrolled,
/// the signed-in app stays behind the prompt. Cancelling or failing past
/// the lockout signs out to the password screen — the password is always
/// the way back in, never a dead end.
class BiometricLockGate extends StatelessWidget {
  const BiometricLockGate({
    super.key,
    required this.strings,
    required this.child,
    required this.onUsePassword,
    this.authenticator = const MethodChannelBiometricAuthenticator(),
    this.store = const BiometricLockStore(),
  });

  final Strings strings;
  final Widget child;
  final VoidCallback onUsePassword;
  final BiometricAuthenticator authenticator;
  final BiometricLockStore store;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => BiometricLockGateCubit(
      authenticator: authenticator,
      store: store,
      reason: strings('biometricReason'),
    ),
    child: BiometricLockGateView(
      strings: strings,
      onUsePassword: onUsePassword,
      child: child,
    ),
  );
}

class BiometricLockGateView extends StatelessWidget {
  const BiometricLockGateView({
    super.key,
    required this.strings,
    required this.child,
    required this.onUsePassword,
  });

  final Strings strings;
  final Widget child;
  final VoidCallback onUsePassword;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return BlocSelector<BiometricLockGateCubit, BiometricLockGateState, bool?>(
      selector: (state) => state.unlocked,
      builder: (context, unlocked) {
        if (unlocked == true) return child;
        return Scaffold(
          body: SafeArea(
            child: Center(
              child: Padding(
                padding: const EdgeInsets.all(Tk.s4),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      t('biometricTitle'),
                      style: flowText(Tk.tLg, w: FontWeight.w600),
                    ),
                    const SizedBox(height: Tk.s4),
                    BiometricUnlockButton(strings: t),
                    const SizedBox(height: Tk.s2),
                    TextButton(
                      onPressed: onUsePassword,
                      child: Text(t('biometricUsePassword')),
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

/// The retry prompt, offered only while another attempt is allowed.
class BiometricUnlockButton extends StatelessWidget {
  const BiometricUnlockButton({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<BiometricLockGateCubit, BiometricLockGateState, bool>(
        selector: (state) => state.canRetry,
        builder: (context, canRetry) => canRetry
            ? FilledButton(
                onPressed: () => context.read<BiometricLockGateCubit>().prompt(
                  reason: strings('biometricReason'),
                ),
                child: Text(strings('biometricUnlock')),
              )
            : const SizedBox.shrink(),
      );
}
