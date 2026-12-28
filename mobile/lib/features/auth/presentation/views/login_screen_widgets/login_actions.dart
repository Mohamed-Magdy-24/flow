import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/dtos/login_view_dto.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

/// The remember-me checkbox row, sign-in only.
class LoginRememberMeRow extends StatelessWidget {
  const LoginRememberMeRow({
    super.key,
    required this.strings,
    required this.cubit,
    required this.dto,
  });

  final Strings strings;
  final LoginCubit cubit;
  final LoginViewDto dto;

  @override
  Widget build(BuildContext context) => InkWell(
    onTap: () => cubit.setRememberMe(!dto.rememberMe),
    borderRadius: BorderRadius.circular(Tk.rSm),
    child: Padding(
      padding: const EdgeInsets.symmetric(vertical: Tk.s1),
      child: Row(
        children: [
          SizedBox(
            height: 24,
            width: 24,
            child: Checkbox(
              value: dto.rememberMe,
              onChanged: (v) => cubit.setRememberMe(v ?? true),
            ),
          ),
          const SizedBox(width: Tk.s2),
          Flexible(
            child: Text(
              strings('rememberMe'),
              style: flowText(Tk.tSm, color: Palette.muted),
            ),
          ),
        ],
      ),
    ),
  );
}

/// The current refusal or failure, in the person's language.
class LoginErrorText extends StatelessWidget {
  const LoginErrorText({
    super.key,
    required this.strings,
    required this.errorKey,
  });

  final Strings strings;
  final String errorKey;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: Tk.s3),
    child: Text(
      strings(errorKey),
      style: flowText(Tk.tXs, color: Palette.danger),
    ),
  );
}

/// The one filled action of the card; a spinner while it runs.
class LoginSubmitButton extends StatelessWidget {
  const LoginSubmitButton({
    super.key,
    required this.strings,
    required this.dto,
    required this.onSubmit,
  });

  final Strings strings;
  final LoginViewDto dto;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      borderRadius: BorderRadius.circular(Tk.rMd),
      boxShadow: dto.busy ? null : Palette.shadowPill,
    ),
    child: FilledButton(
      onPressed: dto.busy ? null : onSubmit,
      child: dto.busy
          ? FlowLoading(
              size: 20,
              ink: Palette.inverseText,
              accent: Palette.inverseText,
            )
          : Text(strings(dto.submitKey)),
    ),
  );
}

/// Back from the code step, or switch between sign-in and sign-up, plus the
/// language switch.
class LoginModeLinks extends StatelessWidget {
  const LoginModeLinks({
    super.key,
    required this.strings,
    required this.cubit,
    required this.dto,
    required this.serverController,
  });

  final Strings strings;
  final LoginCubit cubit;
  final LoginViewDto dto;
  final TextEditingController serverController;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      if (dto.awaitingCode)
        Center(
          child: TextButton(
            onPressed: cubit.cancelCode,
            child: Text(strings('twoFactorBack')),
          ),
        )
      else
        Center(
          child: TextButton(
            onPressed: () => cubit.toggleMode(serverController.text),
            child: Text(strings(dto.toggleKey)),
          ),
        ),
      Center(
        child: TextButton(
          onPressed: context.read<LocaleCubit>().toggle,
          child: Text(strings('language')),
        ),
      ),
    ],
  );
}

/// Single sign-on (#58): rendered only when the server reports a
/// provider enabled; the label is the operator's or the translated
/// default, resolved in the DTO.
class LoginSsoButton extends StatelessWidget {
  const LoginSsoButton({super.key, required this.dto, required this.onPressed});

  final LoginViewDto dto;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) => OutlinedButton(
    onPressed: dto.busy ? null : onPressed,
    child: Text(dto.ssoLabel),
  );
}
