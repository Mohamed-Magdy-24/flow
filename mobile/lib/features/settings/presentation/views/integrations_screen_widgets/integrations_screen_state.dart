part of '../integrations_screen.dart';

class _IntegrationsScreenState extends State<IntegrationsScreen> {
  List<PayloadDto>? _items;
  List<PayloadDto>? _calls;
  String _direction = '';
  String _state = '';
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  Widget build(BuildContext context) => _buildImpl(context);

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
