part of '../login_screen.dart';

class _LoginViewState extends State<_LoginView> {
  final _server = TextEditingController();
  final _name = TextEditingController();
  final _position = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  final _code = TextEditingController();

  @override
  void dispose() {
    for (final c in [
      _server,
      _name,
      _position,
      _email,
      _password,
      _confirm,
      _code,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<LoginCubit>();
    return BlocConsumer<LoginCubit, LoginState>(
      listenWhen: (a, b) => !a.signedIn && b.signedIn,
      listener: (context, state) => context.read<AuthCubit>().signedIn(),
      builder: (context, state) => _form(context, t, cubit, state),
    );
  }
}
