import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/dtos/login_view_dto.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen_widgets/login_view.dart';

/// The fields of the current step: code, server, registration, credentials.
class LoginFields extends StatelessWidget {
  const LoginFields({
    super.key,
    required this.strings,
    required this.cubit,
    required this.dto,
    required this.controllers,
    required this.onSubmit,
  });

  final Strings strings;
  final LoginCubit cubit;
  final LoginViewDto dto;
  final LoginControllers controllers;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      if (dto.awaitingCode) ...[
        FlowField(
          label: strings('twoFactorCode'),
          required: true,
          controller: controllers.code,
          keyboard: TextInputType.text,
          onSubmitted: (_) => onSubmit(),
        ),
        const SizedBox(height: Tk.s4),
      ],
      if (dto.showServer) ...[
        FlowField(
          label: strings('server'),
          required: true,
          controller: controllers.server,
          hint: strings('serverHint'),
          keyboard: TextInputType.url,
        ),
        const SizedBox(height: Tk.s4),
      ],
      if (dto.showRegisterFields)
        LoginRegisterFields(
          strings: strings,
          dto: dto,
          controllers: controllers,
        ),
      if (dto.showCredentials)
        LoginCredentialFields(
          strings: strings,
          dto: dto,
          controllers: controllers,
          onSubmit: onSubmit,
        ),
      if (dto.showConfirm) ...[
        const SizedBox(height: Tk.s4),
        FlowField(
          label: strings('confirmPassword'),
          required: true,
          controller: controllers.confirm,
          obscure: true,
          showLabel: strings('showPassword'),
          hideLabel: strings('hidePassword'),
          onSubmitted: (_) => onSubmit(),
        ),
      ],
    ],
  );
}

/// The administrator's door: the person's name, and the one-time setup code that makes the account.
/// No role, department, location or position: accounts after this one are created from inside.
class LoginRegisterFields extends StatelessWidget {
  const LoginRegisterFields({
    super.key,
    required this.strings,
    required this.dto,
    required this.controllers,
  });

  final Strings strings;
  final LoginViewDto dto;
  final LoginControllers controllers;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      FlowField(
        label: strings('fullName'),
        required: true,
        controller: controllers.name,
        keyboard: TextInputType.name,
        rtlAware: true,
      ),
      if (dto.administratorAvailable) ...[
        const SizedBox(height: Tk.s4),
        FlowField(
          label: strings('setupCode'),
          required: true,
          controller: controllers.activationCode,
          hint: strings('setupCodeHint'),
          keyboard: TextInputType.text,
        ),
      ],
      const SizedBox(height: Tk.s2),
      Text(
        dto.administratorAvailable
            ? strings('adminDoorNote')
            : strings('adminExists'),
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
    ],
  );
}

/// Email and password.
class LoginCredentialFields extends StatelessWidget {
  const LoginCredentialFields({
    super.key,
    required this.strings,
    required this.dto,
    required this.controllers,
    required this.onSubmit,
  });

  final Strings strings;
  final LoginViewDto dto;
  final LoginControllers controllers;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      FlowField(
        label: strings('email'),
        required: true,
        controller: controllers.email,
        keyboard: TextInputType.emailAddress,
      ),
      const SizedBox(height: Tk.s4),
      FlowField(
        label: strings('password'),
        required: true,
        controller: controllers.password,
        obscure: true,
        showLabel: strings('showPassword'),
        hideLabel: strings('hidePassword'),
        onSubmitted: dto.registering ? null : (_) => onSubmit(),
      ),
    ],
  );
}
