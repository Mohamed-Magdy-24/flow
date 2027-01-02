import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/pin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/pin_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/pin_forms.dart';

/// The account page's PIN card: whether a PIN is set, and the one step open at
/// a time (set the first one, or change the one in use).
class PinCard extends StatelessWidget {
  const PinCard({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) =>
        PinCubit(context.read<PinRepository>(), context.read<NoticeCubit>()),
    child: PinCardBody(strings: strings),
  );
}

class PinCardBody extends StatelessWidget {
  const PinCardBody({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) =>
      BlocSelector<PinCubit, PinState, PinState>(
        selector: (state) => state,
        builder: (context, state) => FlowCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                strings('account.pin'),
                style: flowText(Tk.tMd, w: FontWeight.w600),
              ),
              const SizedBox(height: Tk.s1),
              Text(
                strings('account.pinHint'),
                style: flowText(Tk.tXs, color: Palette.muted),
              ),
              const SizedBox(height: Tk.s3),
              PinStatusLine(strings: strings, state: state),
              const SizedBox(height: Tk.s3),
              PinStepBody(strings: strings, state: state),
            ],
          ),
        ),
      );
}

/// Off or on, and the one button that changes it.
class PinStatusLine extends StatelessWidget {
  const PinStatusLine({super.key, required this.strings, required this.state});

  final Strings strings;
  final PinState state;

  @override
  Widget build(BuildContext context) {
    if (state.unavailable) {
      return Text(
        strings('account.pinUnavailable'),
        style: flowText(Tk.tXs, color: Palette.muted),
      );
    }
    final locked = state.status?.lockedUntil;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          state.status?.enabled == true
              ? strings('account.pinOn')
              : strings('account.pinOff'),
          style: flowText(Tk.tSm),
        ),
        if (locked != null && locked.isAfter(DateTime.now())) ...[
          const SizedBox(height: Tk.s1),
          Text(
            strings('account.pinLocked'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
        ],
      ],
    );
  }
}

/// The open step, or the button that opens one.
class PinStepBody extends StatelessWidget {
  const PinStepBody({super.key, required this.strings, required this.state});

  final Strings strings;
  final PinState state;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<PinCubit>();
    switch (state.step) {
      case PinStep.idle:
        final on = state.status?.enabled == true;
        return Align(
          alignment: AlignmentDirectional.centerStart,
          child: FilledButton(
            onPressed: state.unavailable
                ? null
                : () => cubit.open(on ? PinStep.change : PinStep.set),
            child: Text(
              on ? strings('account.pinChange') : strings('account.pinSet'),
            ),
          ),
        );
      case PinStep.set:
        return PinForm(
          strings: strings,
          hint: strings('account.pinSetHint'),
          label: strings('account.pinSet'),
          busy: state.busy,
          ready: state.canSave,
          fields: [
            PinField(
              label: strings('account.currentPassword'),
              value: state.password,
              obscure: true,
              onChanged: cubit.setPassword,
            ),
            PinField(
              label: strings('account.pinNew'),
              value: state.pin,
              onChanged: cubit.setPin,
            ),
          ],
          onSubmit: cubit.save,
          onCancel: cubit.reset,
        );
      case PinStep.change:
        return PinForm(
          strings: strings,
          hint: strings('account.pinChangeHint'),
          label: strings('account.pinChange'),
          busy: state.busy,
          ready: state.canChange,
          fields: [
            PinField(
              label: strings('account.pinCurrent'),
              value: state.currentPin,
              onChanged: cubit.setCurrentPin,
            ),
            PinField(
              label: strings('account.pinNew'),
              value: state.pin,
              onChanged: cubit.setPin,
            ),
          ],
          onSubmit: cubit.change,
          onCancel: cubit.reset,
        );
    }
  }
}
