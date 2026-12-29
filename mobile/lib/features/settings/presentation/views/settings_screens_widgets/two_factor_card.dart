import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/settings/domain/repositories/two_factor_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/two_factor_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/two_factor_card_status.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/two_factor_codes.dart';
import 'package:flow_mobile/features/settings/presentation/views/settings_screens_widgets/two_factor_forms.dart';

/// The account page's second-factor card: what is on now, and the one step
/// open at a time (start, confirm, the codes, turn off, new codes).
class TwoFactorCard extends StatelessWidget {
  const TwoFactorCard({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => BlocProvider(
    create: (_) => TwoFactorCubit(
      context.read<TwoFactorRepository>(),
      context.read<NoticeCubit>(),
    ),
    child: TwoFactorCardBody(strings: strings),
  );
}

class TwoFactorCardBody extends StatelessWidget {
  const TwoFactorCardBody({super.key, required this.strings});

  final Strings strings;

  @override
  Widget build(BuildContext context) => BlocSelector<
    TwoFactorCubit,
    TwoFactorState,
    TwoFactorState
  >(
    selector: (state) => state,
    builder: (context, state) => FlowCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            strings('account.twoFactor'),
            style: flowText(Tk.tMd, w: FontWeight.w600),
          ),
          const SizedBox(height: Tk.s1),
          Text(
            strings('account.twoFactorHint'),
            style: flowText(Tk.tXs, color: Palette.muted),
          ),
          const SizedBox(height: Tk.s3),
          TwoFactorStatusLine(strings: strings, state: state),
          const SizedBox(height: Tk.s3),
          TwoFactorStepBody(strings: strings, state: state),
        ],
      ),
    ),
  );
}

/// The open step, or the two buttons that open one.
class TwoFactorStepBody extends StatelessWidget {
  const TwoFactorStepBody({
    super.key,
    required this.strings,
    required this.state,
  });

  final Strings strings;
  final TwoFactorState state;

  @override
  Widget build(BuildContext context) {
    final cubit = context.read<TwoFactorCubit>();
    switch (state.step) {
      case TwoFactorStep.idle:
        return TwoFactorIdleActions(strings: strings, state: state, onOpen: cubit.open);
      case TwoFactorStep.enroll:
        return TwoFactorEnrollForm(
          strings: strings,
          state: state,
          onPassword: cubit.setPassword,
          onBegin: cubit.begin,
          onCancel: cubit.reset,
        );
      case TwoFactorStep.confirm:
        return TwoFactorConfirmForm(
          strings: strings,
          state: state,
          onCode: cubit.setCode,
          onConfirm: cubit.confirm,
          onCancel: cubit.reset,
        );
      case TwoFactorStep.codes:
        return TwoFactorCodesView(
          strings: strings,
          codes: state.recoveryCodes,
          onDone: cubit.reset,
        );
      case TwoFactorStep.disable:
        return TwoFactorPasswordCodeForm(
          strings: strings,
          state: state,
          hint: strings('account.twoFactorDisableHint'),
          label: strings('account.twoFactorDisable'),
          onPassword: cubit.setPassword,
          onCode: cubit.setCode,
          onConfirm: cubit.disable,
          onCancel: cubit.reset,
        );
      case TwoFactorStep.regenerate:
        return TwoFactorPasswordCodeForm(
          strings: strings,
          state: state,
          hint: strings('account.twoFactorRegenerateHint'),
          label: strings('account.twoFactorRegenerate'),
          onPassword: cubit.setPassword,
          onCode: cubit.setCode,
          onConfirm: cubit.regenerate,
          onCancel: cubit.reset,
        );
    }
  }
}

