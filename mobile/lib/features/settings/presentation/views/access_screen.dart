import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/access_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Account access: give each account the document types, factories and department it needs. admin.access only.
class AccessScreen extends StatelessWidget {
  const AccessScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => AccessCubit(context.read<AdminRepository>()),
      child: Scaffold(
        appBar: adminBar(t, context),
        body: BlocBuilder<AccessCubit, ResourceState<AccessData>>(
          builder: (context, state) {
            if (state is ResourceLoading<AccessData>) return const Padding(padding: EdgeInsets.all(Tk.s4), child: FlowCard(child: Center(child: FlowLoading(size: 64))));
            if (state is ResourceFailed<AccessData>) return Padding(padding: const EdgeInsets.all(Tk.s4), child: FlowFailed(message: failureText(t, state.failure), onRetry: () => context.read<AccessCubit>().reload(), retryLabel: t('retry')));
            final data = (state as ResourceLoaded<AccessData>).data;
            final users = ((data.users['items'] as List<dynamic>?) ?? const []).cast<Map<String, dynamic>>();
            return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
              adminPageTitle(t, t('access.title'), t('access.subtitle')),
              const SizedBox(height: Tk.s4),
              if (users.isEmpty) FlowEmpty(t('access.noUsers')),
              for (final u in users)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    onTap: () async {
                      final cubit = context.read<AccessCubit>();
                      final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Palette.surface, builder: (_) => _AccessSheet(user: u, options: data.options, cubit: cubit));
                      if (ok == true && context.mounted) cubit.reload();
                    },
                    child: Row(children: [
                      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('${u['fullName']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                        Text('${u['email']}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.muted)),
                        Text('${t('access.canCreate')}: ${((u['typeCodes'] as List<dynamic>?) ?? const []).isEmpty ? t('access.none') : (u['typeCodes'] as List).join(' · ')}', style: flowText(Tk.tXs, color: Palette.muted)),
                      ])),
                      FlowBadge(((u['typeCodes'] as List<dynamic>?) ?? const []).isEmpty ? t('access.pending') : t('access.active'), tone: ((u['typeCodes'] as List<dynamic>?) ?? const []).isEmpty ? Tone.warning : Tone.success),
                    ]),
                  ),
                ),
            ]);
          },
        ),
      ),
    );
  }
}

class _AccessSheet extends StatefulWidget {
  const _AccessSheet({required this.user, required this.options, required this.cubit});
  final Map<String, dynamic> user;
  final Map<String, dynamic> options;
  final AccessCubit cubit;
  @override
  State<_AccessSheet> createState() => _AccessSheetState();
}

class _AccessSheetState extends State<_AccessSheet> {
  late final Set<String> _types = {...(widget.user['typeCodes'] as List? ?? const []).cast<String>()};
  late final Set<String> _sites = {...(widget.user['siteIds'] as List? ?? const []).cast<String>()};
  String? _dept;
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  @override
  void initState() {
    super.initState();
    _dept = widget.user['departmentId'] as String?;
  }

  Future<void> _save() async {
    setState(() => _busy = true);
    try {
      await widget.cubit.saveAccess('${widget.user['id']}', {'typeCodes': _types.toList(), 'siteIds': _sites.toList(), 'departmentId': _dept});
      if (!mounted) return; gToast(context, t('access.saved')); Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return; setState(() => _busy = false); gToast(context, failureText(t, e));
    }
  }

  Widget _checks(String label, List<Map<String, dynamic>> items, Set<String> selected, String Function(Map<String, dynamic>) idOf, String Function(Map<String, dynamic>) nameOf) => Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted)),
        for (final it in items)
          CheckboxListTile(
            dense: true,
            contentPadding: EdgeInsets.zero,
            title: Text(nameOf(it), style: flowText(Tk.tSm)),
            value: selected.contains(idOf(it)),
            onChanged: (v) => setState(() => v == true ? selected.add(idOf(it)) : selected.remove(idOf(it))),
          ),
      ]);

  @override
  Widget build(BuildContext context) {
    final types = ((widget.options['types'] as List?) ?? const []).cast<Map<String, dynamic>>();
    final sites = ((widget.options['sites'] as List?) ?? const []).cast<Map<String, dynamic>>();
    final depts = ((widget.options['departments'] as List?) ?? const []).cast<Map<String, dynamic>>();
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('access.editFor').replaceAll('{name}', '${widget.user['fullName']}'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s3),
          _checks(t('access.types'), types, _types, (m) => '${m['code']}', (m) => '${m['code']} · ${t.isAr ? m['nameAr'] : m['nameEn']}'),
          const SizedBox(height: Tk.s3),
          _checks(t('access.sites'), sites, _sites, (m) => '${m['id']}', (m) => '${m['code']} · ${t.isAr ? m['nameAr'] : m['nameEn']}'),
          const SizedBox(height: Tk.s3),
          DropdownButton<String?>(
            isExpanded: true,
            value: _dept,
            hint: Text(t('settings.department')),
            items: [for (final d in depts) DropdownMenuItem(value: '${d['id']}', child: Text(t.isAr ? '${d['nameAr']}' : '${d['nameEn']}'))],
            onChanged: (v) => setState(() => _dept = v),
          ),
          Text(t('access.departmentHint'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5)),
          const SizedBox(height: Tk.s4),
          Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
            TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
            FilledButton(onPressed: _busy ? null : _save, child: Text(t('save'))),
          ]),
        ]),
      ),
    );
  }
}
