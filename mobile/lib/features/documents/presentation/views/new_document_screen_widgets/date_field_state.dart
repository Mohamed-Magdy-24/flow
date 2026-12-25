part of '../new_document_screen.dart';

class _DateFieldState extends State<_DateField> {
  final _shown = TextEditingController();

  @override
  void initState() {
    super.initState();
    _shown.text = _read(widget.controller.text);
    // An autosaved draft restored after this field was built writes the
    // controller from outside; the shown date follows it.
    widget.controller.addListener(_syncShown);
  }

  void _syncShown() {
    final next = _read(widget.controller.text);
    if (_shown.text != next && mounted) setState(() => _shown.text = next);
  }

  String _read(String text) {
    final d = DateTime.tryParse(text);
    return d == null
        ? ''
        : formatDate(d, isAr: context.read<LocaleCubit>().state.isAr);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_syncShown);
    _shown.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isAr = context.watch<LocaleCubit>().state.isAr;
    return GestureDetector(
      onTap: () async {
        final d = await showDatePicker(
          context: context,
          initialDate: DateTime.now(),
          firstDate: DateTime(2020),
          lastDate: DateTime(2100),
        );
        if (d == null) return;
        widget.controller.text = isoDate(d);
        setState(() => _shown.text = formatDate(d, isAr: isAr));
      },
      child: AbsorbPointer(
        child: FlowField(label: widget.label, controller: _shown),
      ),
    );
  }
}
