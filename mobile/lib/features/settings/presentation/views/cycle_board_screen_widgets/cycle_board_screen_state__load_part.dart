part of '../cycle_board_screen.dart';

extension _CycleBoardScreenStateParts1 on _CycleBoardScreenState {
  Future<void> _load() async {
    try {
      final cycles = await context.read<AdminRepository>().cycles();
      // The cycle that runs this type: the one the type points at, or the one built on its code.
      final mine = cycles.where((c) {
        final code = '${c['docTypeCode'] ?? ''}';
        final cycleCode = '${c['code'] ?? ''}';
        return code == widget.typeCode ||
            cycleCode == widget.typeCode ||
            cycleCode.startsWith('${widget.typeCode}_');
      }).toList();
      if (_isMounted) {
        _updateState(() => _canvas = mine.isEmpty ? null : mine.first);
      }
    } catch (e) {
      if (_isMounted) _updateState(() => _error = e);
    }
  }

  List<PayloadDto> _list(Object? raw) => (raw as List<dynamic>? ?? const [])
      .whereType<Map<String, Object?>>()
      .map((e) => PayloadDto.fromDynamic(e))
      .toList();

  String _text(Object? value) => value == null ? '' : '$value';
  Widget _buildImpl(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final nodes =
        _list(_canvas?['nodes'])
            .where(
              (n) =>
                  _text(n['kind']) == 'approval' ||
                  _text(n['kind']) == 'subflow',
            )
            .toList()
          ..sort(
            (a, b) => ((a.number('stepNo'))?.toInt() ?? 0).compareTo(
              (b.number('stepNo'))?.toInt() ?? 0,
            ),
          );
    final edges = _list(_canvas?['edges']);
    final byId = {for (final n in _list(_canvas?['nodes'])) _text(n['id']): n};

    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(
          icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft,
          tooltip: t('back'),
          onPressed: () => Navigator.of(context).maybePop(),
        ),
        actions: [
          LangPill(
            label: t('language'),
            onPressed: context.read<LocaleCubit>().toggle,
          ),
        ],
      ),
      body: _error != null
          ? ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: [
                FlowCard(
                  child: Text(
                    t('common.error'),
                    style: flowText(Tk.tSm, color: Palette.muted),
                  ),
                ),
              ],
            )
          : _canvas == null
          ? ListView(
              padding: const EdgeInsets.all(Tk.s4),
              children: const [FlowLoadingView(size: 64, inCard: true)],
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                PageIn(
                  child: Text(
                    widget.title,
                    style: flowText(
                      Tk.tDisplay,
                      w: FontWeight.w600,
                      height: 1.15,
                      letter: -0.68,
                    ),
                  ),
                ),
                const SizedBox(height: Tk.s2),
                PageIn(
                  child: Text(
                    t('cycleBoardNote'),
                    style: flowText(Tk.tSm, color: Palette.muted, height: 1.5),
                  ),
                ),
                const SizedBox(height: Tk.s4),
        if ((_canvas?.string('id') ?? '').isNotEmpty) CycleVersionsPanel(api: getIt<ApiClient>(), cycleId: (_canvas?.string('id') ?? '')),
                if (nodes.isEmpty)
                  PageIn(
                    child: FlowCard(
                      child: Text(
                        t('detail.timelineEmpty'),
                        style: flowText(Tk.tSm, color: Palette.muted),
                      ),
                    ),
                  ),
                for (final node in nodes) _stage(t, node, edges, byId),
              ],
            ),
    );
  }

  /// The field and the operator a condition names are keys, not words: `amount` and `gt`, and the
  /// demo data still carries the older `>` spelling. Both go through the catalogue, the same way a
  /// form's field labels do, and a key the catalogue has never heard of shows nothing rather than
  /// printing itself on the screen.
  String _conditionField(Strings t, String field) {
    if (field.isEmpty) return '';
    final direct = t('canvas.field.$field');
    if (direct != 'canvas.field.$field') return direct;
    final plain = t(field);
    if (plain != field) return plain;
    debugPrint(
      'MISSING CONDITION FIELD LABEL: field=$field - the catalogue has no entry for it',
    );
    return '';
  }

  String _conditionOp(Strings t, String op) {
    const legacy = {
      ">": "gt",
      ">=": "gte",
      "<": "lt",
      "<=": "lte",
      "=": "eq",
      "!=": "neq",
    };
    final key = legacy[op] ?? op;
    if (key.isEmpty) return '';
    final word = t('canvas.op.$key');
    if (word != 'canvas.op.$key') return word;
    debugPrint(
      'MISSING CONDITION OPERATOR LABEL: op=$op - the catalogue has no entry for it',
    );
    return '';
  }
}
