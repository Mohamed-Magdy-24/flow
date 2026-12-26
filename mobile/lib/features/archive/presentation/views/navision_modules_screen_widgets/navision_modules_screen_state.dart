part of '../navision_modules_screen.dart';

class _NavisionModulesScreenState extends State<NavisionModulesScreen> {
  final _q = TextEditingController();
  List<PayloadDto> _modules = const [];
  PayloadDto? _selected;
  List<PayloadDto> _records = const [];
  bool _loaded = false;
  bool _writable = false;
  Timer? _poll;

  @override
  void initState() {
    super.initState();
    _loadModules();
    _poll = Timer.periodic(
      const Duration(seconds: 5),
      (_) => _loadRecords(silent: true),
    );
  }

  @override
  void dispose() {
    _poll?.cancel();
    _q.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _buildImpl(context);

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
