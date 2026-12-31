import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/dtos/login_view_dto.dart';
import 'package:flow_mobile/features/auth/presentation/views/login_screen_widgets/login_card.dart';

/// The text controllers of the sign-in form, owned and disposed together.
class LoginControllers {
  final server = TextEditingController();
  final name = TextEditingController();
  final activationCode = TextEditingController();
  final email = TextEditingController();
  final password = TextEditingController();
  final confirm = TextEditingController();
  final code = TextEditingController();

  void dispose() {
    for (final c in [server, name, activationCode, email, password, confirm, code]) {
      c.dispose();
    }
  }
}

class LoginView extends StatefulWidget {
  const LoginView({super.key});

  @override
  State<LoginView> createState() => _LoginViewState();
}

class _LoginViewState extends State<LoginView> {
  final _controllers = LoginControllers();

  @override
  void initState() {
    super.initState();
    // Single sign-on appears only when this server has a provider
    // enabled; re-ask when the person edits the server address.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        context.read<LoginCubit>().loadSsoStatus(_controllers.server.text);
      }
    });
    _controllers.server.addListener(_onServerChanged);
  }

  void _onServerChanged() {
    if (mounted) {
      context.read<LoginCubit>().loadSsoStatus(_controllers.server.text);
    }
  }

  @override
  void dispose() {
    _controllers.server.removeListener(_onServerChanged);
    _controllers.dispose();
    super.dispose();
  }

  void _submit(LoginCubit cubit) => cubit.state.awaitingCode
      ? cubit.submitCode(_controllers.code.text)
      : cubit.submit(
          LoginForm(
            server: _controllers.server.text,
            email: _controllers.email.text,
            password: _controllers.password.text,
            confirm: _controllers.confirm.text,
            name: _controllers.name.text,
            activationCode: _controllers.activationCode.text,
          ),
        );

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<LoginCubit>();
    return BlocListener<LoginCubit, LoginState>(
      listenWhen: (a, b) => !a.signedIn && b.signedIn,
      listener: (context, state) => context.read<AuthCubit>().signedIn(),
      child: BlocSelector<LoginCubit, LoginState, LoginViewDto>(
        selector: (state) => LoginViewDto.fromState(
          state,
          strings: t,
          serverIsCompiled: AppConfig.serverIsCompiled,
        ),
        builder: (context, dto) => LoginCard(
          strings: t,
          cubit: cubit,
          dto: dto,
          controllers: _controllers,
          onSubmit: () => _submit(cubit),
        ),
      ),
    );
  }
}
