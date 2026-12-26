part of '../signature_section.dart';

class _SignatureViewState extends State<_SignatureView> {
  /// Bumped when a photo draft replaces the pad, so the pad starts empty
  /// instead of showing strokes that are no longer the draft.
  int _padEpoch = 0;
  final _label = TextEditingController();
  bool _activateOnAdd = true;
  PayloadDto? _replacing;

  @override
  void dispose() {
    _label.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => _buildImpl(context);

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
