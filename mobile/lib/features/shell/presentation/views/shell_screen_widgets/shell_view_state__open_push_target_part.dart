part of '../shell_screen.dart';

extension _ShellViewStateParts1 on _ShellViewState {
  void _openPushTarget() {
    final target = _push?.pendingTarget.value;
    if (target == null || !_isMounted) return;
    _push!.pendingTarget.value = null;
    final documentId = target.documentId;
    if (documentId != null) {
      _openDoc(documentId);
    } else {
      _open(ShellView.notifications);
    }
  }

  ShellCubit get _cubit => context.read<ShellCubit>();
  ShellState get _st => _cubit.state;
  PayloadDto? get _me => _st.me;
  bool get _approver => _st.approver;
  ShellView get _current => _st.view;
  List<PayloadDto> get _sites => _st.sites;
  List<PayloadDto> get _types => _st.types;

  void _checkGuideBadge() {
    final me = _me;
    if (me == null) return;
    final signature = '${me.value('id')}:${me.value('roles')}';
    if (_guideCheckedFor == signature) return;
    _guideCheckedFor = signature;
    context
        .read<ProfileRepository>()
        .guideState()
        .then((guides) {
          if (!_isMounted) return;
          final pending =
              (guides.value('pendingGuideRoles') as List<dynamic>? ?? const [])
                  .length;
          if (pending != _guideBadge) _updateState(() => _guideBadge = pending);
        })
        .catchError((Object _) {
          // No guide state on this server: no badge, the Guide still works.
        });
  }

  Future<void> _newDocument() async {
    final id = await context.pushNamed<String>(
      FlowRoute.newDocument.name,
      extra: NewDocumentArgs(
        types: _types,
        sites: [for (final s in _sites) SiteDto.fromJson(s)],
        canOnBehalf: _me?['effective']?['documents.createOnBehalf'] == true,
        ownerId: _me?['id'] as String?,
      ),
    );
    if (id == null || !_isMounted) return;
    _reload();
    _openDoc(id);
  }

  void _open(ShellView v) {
    if (v != _current) _search.clear();
    _cubit.open(v);
  }

  void _reload() => _cubit.reload();

  String _title(Strings t) => switch (_current) {
    ShellView.home => t('navHome'),
    ShellView.mine => t('navMine'),
    ShellView.all => t('navAll'),
    ShellView.approvals => t('navApprovals'),
    ShellView.notifications => t('navNotifications'),
    ShellView.messages => t('inboxTitle'),
  };
}
