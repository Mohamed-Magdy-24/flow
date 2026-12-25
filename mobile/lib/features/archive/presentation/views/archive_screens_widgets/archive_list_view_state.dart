part of '../archive_screens.dart';

class _ArchiveListViewState extends State<_ArchiveListView> {
  final _q = TextEditingController();
  final _type = TextEditingController();
  String? _site;
  String? _dateFrom;
  String? _dateTo;
  bool _mine = false;
  bool? _hasFiles;
  String? _sort;
  bool _filtersOpen = false;

  @override
  Widget build(BuildContext context) => _buildImpl(context);

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
