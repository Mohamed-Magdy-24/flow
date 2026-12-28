import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/productivity/biometric_gate.dart';
import 'package:flow_mobile/features/productivity/biometric_lock_cubits.dart';

/// The biometric lock switch on the account security card (#37). Turning
/// it on first proves the prompt works on this phone; where no biometric
/// is enrolled or available the switch stays off and says why.
class BiometricLockTile extends StatelessWidget {
  const BiometricLockTile({
    super.key,
    required this.strings,
    this.authenticator = const MethodChannelBiometricAuthenticator(),
    this.store = const BiometricLockStore(),
  });

  final Strings strings;
  final BiometricAuthenticator authenticator;
  final BiometricLockStore store;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) =>
        BiometricLockTileCubit(authenticator: authenticator, store: store),
    child: BiometricLockTileView(strings: strings),
  );
}

class BiometricLockTileView extends StatelessWidget {
  const BiometricLockTileView({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) {
    final t = strings;
    return Padding(
      padding: const EdgeInsets.only(top: Tk.s4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  t('biometricTitle'),
                  style: flowText(Tk.tSm, w: FontWeight.w600),
                ),
                const SizedBox(height: Tk.s1),
                BiometricLockNote(strings: t),
              ],
            ),
          ),
          BiometricLockSwitch(strings: t),
        ],
      ),
    );
  }
}

/// Why the switch can or cannot move, in the reader's language.
class BiometricLockNote extends StatelessWidget {
  const BiometricLockNote({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        BiometricLockTileCubit,
        BiometricLockTileState,
        BiometricAvailability?
      >(
        selector: (state) => state.availability,
        builder: (context, availability) {
          final note = switch (availability) {
            BiometricAvailability.notEnrolled => strings(
              'biometricNotEnrolled',
            ),
            BiometricAvailability.unavailable => strings(
              'biometricUnavailable',
            ),
            _ => strings('biometricHint'),
          };
          return Text(note, style: flowText(Tk.tXs, color: Palette.muted));
        },
      );
}

class BiometricLockSwitch extends StatelessWidget {
  const BiometricLockSwitch({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<
        BiometricLockTileCubit,
        BiometricLockTileState,
        ({bool value, bool enabled})
      >(
        selector: (state) =>
            (value: state.enabled ?? false, enabled: state.switchEnabled),
        builder: (context, selection) => Switch(
          value: selection.value,
          onChanged: selection.enabled
              ? (value) => context.read<BiometricLockTileCubit>().toggle(
                  value,
                  reason: strings('biometricReason'),
                )
              : null,
        ),
      );
}
