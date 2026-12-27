part of '../new_document_screen.dart';

class _NewDocumentFormState extends State<_NewDocumentForm> {
  PayloadDto? _type;
  String? _siteId;
  String? _onBehalfId;
  final _summary = TextEditingController();
  final _amount = TextEditingController();
  final _currency = TextEditingController(text: 'EGP');
  final _values = <String, TextEditingController>{};

  /// Inline refusals by field key ('summary', 'amount', 'currency', or a
  /// form field's key), shown under the field itself.
  final _errors = <String, String>{};
  final _fieldKeys = <String, GlobalKey>{};
  Timer? _autosaveTimer;
  bool _autosaved = false;

  @override
  void initState() {
    super.initState();
    _siteId = widget.sites.isEmpty
        ? null
        : (widget.sites.firstWhere(
                (s) => s.boolean('isDefault') == true,
                orElse: () => widget.sites.first,
              )['id']
              as String);
    if (widget.types.length == 1) _type = widget.types.first;
    _summary.addListener(_scheduleAutosave);
    _currency.addListener(_scheduleAutosave);
    _restore();
  }

  @override
  void dispose() {
    _autosaveTimer?.cancel();
    for (final c in [_summary, _amount, _currency, ..._values.values]) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) =>
      BlocSelector<NewDocumentCubit, NewDocumentState, NewDocumentState>(selector: (state) => state, builder: (context, state) => _page(context, state),
      );

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
