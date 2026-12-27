part of '../settings_screens.dart';

class _AccountViewState extends State<_AccountView> {
  final _name = TextEditingController(),
      _job = TextEditingController(),
      _phone = TextEditingController();
  final _cur = TextEditingController(),
      _new = TextEditingController(),
      _conf = TextEditingController();

  @override
  Widget build(BuildContext context) =>
      BlocConsumer<AccountCubit, AccountState>(
        listenWhen: (a, b) => !identical(a.me, b.me) && b.me != null,
        listener: (context, state) {
          final me = state.me!;
          _name.text = '${me.value('fullName') ?? ''}';
          _job.text = '${me.value('jobTitle') ?? ''}';
          _phone.text = '${me.value('phone') ?? ''}';
        },
        builder: (context, state) => _page(context, state),
      );

  void _updateState(VoidCallback fn) => setState(fn);
}
