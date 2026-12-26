part of '../portal_screen.dart';

class _PortalViewState extends State<_PortalView> {
  final _username = TextEditingController();
  final _password = TextEditingController();
  final _q = TextEditingController();
  final _type = TextEditingController();
  String _environment = 'production';
  String? _connectionId;
  String? _from;
  String? _to;
  List<PayloadDto> _papers = const [];
  bool _papersLoaded = false;

  @override
  Widget build(BuildContext context) => _buildImpl(context);

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
