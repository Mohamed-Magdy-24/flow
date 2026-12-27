part of '../document_filters_sheet.dart';

class _FiltersSheetState extends State<_FiltersSheet> {
  final _ctls = {
    for (final k in [
      'createdFrom',
      'createdTo',
      'amountMin',
      'amountMax',
      'currency',
    ])
      k: TextEditingController(),
  };
  String _creatorId = '';
  String _handlerId = '';
  String _siteId = '';

  @override
  void initState() {
    super.initState();
    final f = context.read<ShellCubit>().state.filters;
    for (final e in _ctls.entries) {
      e.value.text = f[e.key] ?? '';
    }
    _creatorId = f.value('creatorId') ?? '';
    _handlerId = f.value('handlerId') ?? '';
    _siteId = f.value('siteId') ?? '';
  }

  @override
  void dispose() {
    for (final c in _ctls.values) {
      c.dispose();
    }
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _buildImpl(context);

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
