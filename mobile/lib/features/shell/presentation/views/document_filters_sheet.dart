import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';

/// The document filter sheet: the same set the web list offers — creation days, amount
/// range, creator, current handler, factory — and the saved filters, own and shared.
/// A shared filter can be applied here; only its owner can rename, edit, share or
/// delete it, and the server enforces that whatever this sheet shows.
Future<void> documentFiltersSheet(BuildContext context) async {
  final cubit = context.read<ShellCubit>();
  await cubit.loadFilterSheet();
  if (!context.mounted) return;
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Palette.surface,
    builder: (_) => BlocProvider.value(value: cubit, child: const _FiltersSheet()),
  );
}

class _FiltersSheet extends StatefulWidget {
  const _FiltersSheet();
  @override
  State<_FiltersSheet> createState() => _FiltersSheetState();
}

class _FiltersSheetState extends State<_FiltersSheet> {
  final _ctls = {for (final k in ['createdFrom', 'createdTo', 'amountMin', 'amountMax', 'currency']) k: TextEditingController()};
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
    _creatorId = f['creatorId'] ?? '';
    _handlerId = f['handlerId'] ?? '';
    _siteId = f['siteId'] ?? '';
  }

  @override
  void dispose() {
    for (final c in _ctls.values) {
      c.dispose();
    }
    super.dispose();
  }

  ShellCubit get _cubit => context.read<ShellCubit>();

  Future<void> _run(Strings t, Future<void> Function() job, [String? doneKey]) async {
    try {
      await job();
      if (mounted && doneKey != null) gToast(context, t(doneKey));
    } catch (e) {
      if (mounted) gToast(context, Failure.from(e).sentence(t));
    }
  }

  Map<String, String> _values() => {
        for (final e in _ctls.entries) e.key: e.key == 'currency' ? e.value.text.trim().toUpperCase() : e.value.text.trim(),
        'creatorId': _creatorId,
        'handlerId': _handlerId,
        'siteId': _siteId,
      };

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return BlocBuilder<ShellCubit, ShellState>(
      builder: (context, state) {
        final people = {'': t('documents.anyPerson'), for (final u in state.directory) '${u['id']}': '${u['fullName']}'};
        return SafeArea(
          child: Padding(
            padding: EdgeInsets.only(left: Tk.s4, right: Tk.s4, top: Tk.s4, bottom: MediaQuery.of(context).viewInsets.bottom + Tk.s4),
            child: SingleChildScrollView(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                Text(t('documents.moreFilters'), style: flowText(Tk.tLg, w: FontWeight.w600)),
                const SizedBox(height: Tk.s4),
                Row(children: [
                  Expanded(child: FlowField(label: t('documents.createdFrom'), controller: _ctls['createdFrom']!, hint: '2026-12-01')),
                  const SizedBox(width: Tk.s3),
                  Expanded(child: FlowField(label: t('documents.createdTo'), controller: _ctls['createdTo']!, hint: '2026-12-31')),
                ]),
                const SizedBox(height: Tk.s3),
                Row(children: [
                  Expanded(child: FlowField(label: t('documents.amountMin'), controller: _ctls['amountMin']!, keyboard: const TextInputType.numberWithOptions(decimal: true))),
                  const SizedBox(width: Tk.s3),
                  Expanded(child: FlowField(label: t('documents.amountMax'), controller: _ctls['amountMax']!, keyboard: const TextInputType.numberWithOptions(decimal: true))),
                  const SizedBox(width: Tk.s3),
                  Expanded(child: FlowField(label: t('documents.currency'), controller: _ctls['currency']!)),
                ]),
                const SizedBox(height: Tk.s3),
                FlowPicker(label: t('documents.creator'), placeholder: t('documents.anyPerson'), value: _creatorId.isEmpty ? null : _creatorId, options: () => people, onChanged: (v) => setState(() => _creatorId = v)),
                const SizedBox(height: Tk.s3),
                FlowPicker(label: t('documents.handler'), placeholder: t('documents.anyPerson'), value: _handlerId.isEmpty ? null : _handlerId, options: () => people, onChanged: (v) => setState(() => _handlerId = v)),
                const SizedBox(height: Tk.s3),
                FlowPicker(
                  label: t('documents.factory'),
                  placeholder: t('documents.allFactories'),
                  value: _siteId.isEmpty ? null : _siteId,
                  options: () => {'': t('documents.allFactories'), for (final s in state.sites) '${s['id']}': '${t.isAr ? s['nameAr'] ?? s['nameEn'] : s['nameEn'] ?? s['nameAr'] ?? s['code']}'},
                  onChanged: (v) => setState(() => _siteId = v),
                ),
                const SizedBox(height: Tk.s4),
                Row(children: [
                  FilledButton(
                    onPressed: () async {
                      await _cubit.applyFilters(_values());
                      if (context.mounted) Navigator.of(context).pop();
                    },
                    child: Text(t('documents.apply')),
                  ),
                  const SizedBox(width: Tk.s3),
                  TextButton(
                    onPressed: () async {
                      await _cubit.clearFilters();
                      if (context.mounted) Navigator.of(context).pop();
                    },
                    child: Text(t('documents.clearFilters')),
                  ),
                  const Spacer(),
                  TextButton(onPressed: () => _saveCurrent(t), child: Text(t('documents.saveFilter'))),
                ]),
                const SizedBox(height: Tk.s5),
                Text(t('documents.savedFilters'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s2),
                if (state.savedFilters.isEmpty) Text(t('documents.savedFiltersPlaceholder'), style: flowText(Tk.tSm, color: Palette.muted)),
                for (final saved in state.savedFilters) _savedRow(t, state, saved),
              ]),
            ),
          ),
        );
      },
    );
  }

  Future<void> _saveCurrent(Strings t) async {
    final r = await askFields(context, t, icon: LucideIcons.bookmark, title: t('documents.saveFilterTitle'), labels: [t('documents.filterName')]);
    if (r == null || !mounted) return;
    await _cubit.applyFilters(_values());
    await _run(t, () => _cubit.saveCurrentFilter(r.first), 'documents.filterSaved');
  }

  Widget _savedRow(Strings t, ShellState state, JsonMap saved) {
    final mine = saved['mine'] == true;
    final id = '${saved['id']}';
    return Padding(
      padding: const EdgeInsets.only(bottom: Tk.s2),
      child: FlowCard(
        padding: const EdgeInsets.all(Tk.s3),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            Expanded(
              child: Text(
                mine ? '${saved['name']}' : '${saved['name']} · ${t('documents.sharedBy').replaceAll('{name}', '${saved['ownerName']}')}',
                style: flowText(Tk.tSm, w: FontWeight.w600),
              ),
            ),
            TextButton(
              onPressed: () async {
                await _cubit.applySavedFilter(saved);
                if (mounted) Navigator.of(context).pop();
              },
              child: Text(t('documents.apply')),
            ),
          ]),
          if (mine)
            Wrap(spacing: Tk.s2, children: [
              TextButton(onPressed: () => _rename(t, id), child: Text(t('documents.renameFilter'))),
              TextButton(onPressed: () => _run(t, () => _cubit.updateSavedFilterToCurrent(id), 'documents.filterUpdated'), child: Text(t('documents.editFilter'))),
              TextButton(onPressed: () => _share(t, state, saved), child: Text(t('documents.shareFilter'))),
              TextButton(onPressed: () => _run(t, () => _cubit.deleteSavedFilter(id), 'documents.filterDeleted'), child: Text(t('common.delete'))),
            ]),
        ]),
      ),
    );
  }

  Future<void> _rename(Strings t, String id) async {
    final r = await askFields(context, t, icon: LucideIcons.pencil, title: t('documents.renameFilter'), labels: [t('documents.filterName')]);
    if (r == null || !mounted) return;
    await _run(t, () => _cubit.renameSavedFilter(id, r.first), 'documents.filterUpdated');
  }

  Future<void> _share(Strings t, ShellState state, JsonMap saved) async {
    final id = '${saved['id']}';
    var kind = 'user';
    var target = '';
    final shares = ((saved['shares'] as List<dynamic>?) ?? const []).cast<JsonMap>();
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, set) => SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(Tk.s4),
            child: SingleChildScrollView(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                Text(t('documents.shareFilterTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)),
                const SizedBox(height: Tk.s2),
                Text(t('documents.shareHint'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
                const SizedBox(height: Tk.s4),
                FlowPicker(
                  label: t('documents.shareFilter'),
                  placeholder: t('documents.shareWithPerson'),
                  value: kind,
                  options: () => {'user': t('documents.shareWithPerson'), 'role': t('documents.shareWithRole'), 'site': t('documents.shareWithFactory')},
                  onChanged: (v) => set(() {
                    kind = v;
                    target = '';
                  }),
                ),
                const SizedBox(height: Tk.s3),
                if (kind == 'user')
                  FlowPicker(
                    label: t('documents.shareWithPerson'),
                    placeholder: t('common.choose'),
                    value: target.isEmpty ? null : target,
                    options: () => {for (final u in state.directory) '${u['id']}': '${u['fullName']}'},
                    onChanged: (v) => set(() => target = v),
                  )
                else if (kind == 'role')
                  FlowPicker(
                    label: t('documents.shareWithRole'),
                    placeholder: t('common.choose'),
                    value: target.isEmpty ? null : target,
                    options: () => {for (final r in state.roles) r: t('roles.$r') == 'roles.$r' ? r : t('roles.$r')},
                    onChanged: (v) => set(() => target = v),
                  )
                else
                  FlowPicker(
                    label: t('documents.shareWithFactory'),
                    placeholder: t('common.choose'),
                    value: target.isEmpty ? null : target,
                    options: () => {for (final s in state.sites) '${s['id']}': '${t.isAr ? s['nameAr'] ?? s['nameEn'] : s['nameEn'] ?? s['nameAr'] ?? s['code']}'},
                    onChanged: (v) => set(() => target = v),
                  ),
                const SizedBox(height: Tk.s4),
                Row(children: [
                  FilledButton(
                    onPressed: target.isEmpty
                        ? null
                        : () async {
                            await _run(t, () => _cubit.shareSavedFilter(id, {'subjectKind': kind, if (kind == 'user') 'userId': target, if (kind == 'role') 'role': target, if (kind == 'site') 'siteId': target}), 'documents.filterShared');
                            if (ctx.mounted) Navigator.of(ctx).pop();
                          },
                    child: Text(t('documents.shareFilter')),
                  ),
                  const SizedBox(width: Tk.s3),
                  TextButton(onPressed: () => Navigator.of(ctx).pop(), child: Text(t('common.close'))),
                ]),
                const SizedBox(height: Tk.s4),
                if (shares.isEmpty)
                  Text(t('documents.noShares'), style: flowText(Tk.tSm, color: Palette.muted))
                else
                  for (final share in shares)
                    Row(children: [
                      Expanded(child: Text('${share['subjectUserName'] ?? share['subjectRole'] ?? share['subjectSiteCode'] ?? ''}', style: flowText(Tk.tSm))),
                      TextButton(
                        onPressed: () async {
                          await _run(t, () => _cubit.unshareSavedFilter(id, '${share['id']}'), 'documents.filterUnshared');
                          if (ctx.mounted) Navigator.of(ctx).pop();
                        },
                        child: Text(t('common.delete')),
                      ),
                    ]),
              ]),
            ),
          ),
        ),
      ),
    );
  }
}
