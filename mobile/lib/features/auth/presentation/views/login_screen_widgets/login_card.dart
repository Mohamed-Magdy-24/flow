import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/dtos/login_view_dto.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen_widgets/login_actions.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen_widgets/login_fields.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen_widgets/login_view.dart';

/// The centred sign-in card: logo, heading, fields and actions.
class LoginCard extends StatelessWidget {
  const LoginCard({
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
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    final layout = LoginLayoutDto.fromMetrics(
      width: size.width,
      shortestSide: size.shortestSide,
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
                  padding: EdgeInsets.all(layout.cardPad),
                  child: LoginCardBody(
                    strings: strings,
                    cubit: cubit,
                    dto: dto,
                    controllers: controllers,
                    logoSize: layout.logoSize,
                    onSubmit: onSubmit,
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

/// Everything inside the card, top to bottom.
class LoginCardBody extends StatelessWidget {
  const LoginCardBody({
    super.key,
    required this.strings,
    required this.cubit,
    required this.dto,
    required this.controllers,
    required this.logoSize,
    required this.onSubmit,
  });

  final Strings strings;
  final LoginCubit cubit;
  final LoginViewDto dto;
  final LoginControllers controllers;
  final double logoSize;
  final VoidCallback onSubmit;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Center(child: FlowLogo(size: logoSize)),
      const SizedBox(height: Tk.s3),
      LoginHeading(strings: strings, dto: dto),
      const SizedBox(height: Tk.s6),
      LoginFields(
        strings: strings,
        cubit: cubit,
        dto: dto,
        controllers: controllers,
        onSubmit: onSubmit,
      ),
      if (dto.showRememberMe) ...[
        const SizedBox(height: Tk.s3),
        LoginRememberMeRow(strings: strings, cubit: cubit, dto: dto),
      ],
      if (dto.errorKey != null)
        LoginErrorText(strings: strings, errorKey: dto.errorKey!),
      const SizedBox(height: Tk.s4),
      LoginSubmitButton(strings: strings, dto: dto, onSubmit: onSubmit),
      if (dto.showSso) ...[
        const SizedBox(height: Tk.s3),
        LoginSsoButton(
          dto: dto,
          onPressed: () => cubit.signInWithSso(controllers.server.text),
        ),
      ],
      const SizedBox(height: Tk.s3),
      LoginModeLinks(
        strings: strings,
        cubit: cubit,
        dto: dto,
        serverController: controllers.server,
      ),
    ],
  );
}

/// The card title and its one-line hint.
class LoginHeading extends StatelessWidget {
  const LoginHeading({super.key, required this.strings, required this.dto});

  final Strings strings;
  final LoginViewDto dto;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Text(
        strings(dto.titleKey),
        textAlign: TextAlign.center,
        style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.5),
      ),
      const SizedBox(height: Tk.s3),
      Text(
        strings(dto.hintKey),
        textAlign: TextAlign.center,
        style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
      ),
    ],
  );
}
