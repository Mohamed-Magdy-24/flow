part of '../navision_archive_screen.dart';

class _NavisionArchiveScreenState extends State<NavisionArchiveScreen> {
  final _q = TextEditingController();
  final _type = TextEditingController();
  List<PayloadDto> _sources = const [];
  PayloadDto? _selected;
  List<PayloadDto> _papers = const [];
  bool _loaded = false;
  bool _truncated = false;
  String? _from;
  String? _to;

  @override
  void initState() {
    super.initState();
    _loadSources();
  }

  @override
  Widget build(BuildContext context) => _buildImpl(context);

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
