part of '../shell_screen.dart';

class _ShellViewState extends State<_ShellView> {
  final _scaffold = GlobalKey<ScaffoldState>();
  final _search = TextEditingController();

  /// Pending role guides, badged on the drawer's Guide row. Read once per
  /// account signature; the Guide itself acks them as tutorials complete.
  int _guideBadge = 0;
  String? _guideCheckedFor;

  PushService? _push;

  @override
  void initState() {
    super.initState();
    // A tapped outside-app notification lands here: the document it names,
    // or the notifications list. The cold-start tap is read now that the
    // shell (and the sign-in behind it) exists.
    _push = context.read<PushService>();
    _push!.pendingTarget.addListener(_openPushTarget);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _push?.loadInitialTarget();
      _openPushTarget();
    });
  }

  @override
  void dispose() {
    _push?.pendingTarget.removeListener(_openPushTarget);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => BlocSelector<ShellCubit, ShellState, ShellState>(selector: (state) => state, builder: (context, state) => _page(context, state),
  );

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
