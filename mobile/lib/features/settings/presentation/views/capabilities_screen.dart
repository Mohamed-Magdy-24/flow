import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Per-user allow/deny on top of position roles, global or limited to one factory. Same model as the web dialog: default follows the roles, then the global override.
class CapabilitiesScreen extends StatelessWidget {
  const CapabilitiesScreen({super.key, required this.user});
  final Map<String, dynamic> user;

  IconData _areaIcon(String a) => switch (a) {
        'visibility' => LucideIcons.eye,
        'documents' => LucideIcons.fileText,
        'files' => LucideIcons.paperclip,
        'approvals' => LucideIcons.checkCheck,
        'tracking' => LucideIcons.route,
        'reports' => LucideIcons.chartPie,
        'archive' => LucideIcons.archive,
        'users' => LucideIcons.users,
        'security' => LucideIcons.shieldCheck,
        'communication' => LucideIcons.megaphone,
        'delegations' => LucideIcons.userCheck,
        _ => LucideIcons.slidersHorizontal,
      };

  Widget _seg(BuildContext context, Strings t, CapabilitiesCubit cubit, CapabilitiesState state, Map<String, dynamic> c) {
    final cur = state.values[state.scope]?['${c['key']}'] ?? 'default';
    Widget chip(String v, String label) {
      final on = cur == v;
      final tone = v == 'allow' ? Palette.success : v == 'deny' ? Palette.danger : Palette.text;
      return Expanded(
        child: GestureDetector(
          onTap: () => cubit.setValue('${c['key']}', v),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: Tk.s2),
            alignment: Alignment.center,
            decoration: BoxDecoration(color: on ? tone : Tk.transparent, borderRadius: BorderRadius.circular(Tk.rMd)),
            child: Text(label, style: flowText(Tk.tXs, w: FontWeight.w600, color: on ? Palette.inverseText : Palette.muted)),
          ),
        ),
      );
    }
    return Container(
      decoration: BoxDecoration(color: Palette.bg, border: Border.all(color: Palette.border), borderRadius: BorderRadius.circular(Tk.rMd)),
      padding: const EdgeInsets.all(2),
      child: Row(children: [
        chip('default', t('capabilities.default').replaceAll('{state}', cubit.defaultState(c) ? t('capabilities.has') : t('capabilities.hasNot'))),
        chip('allow', t('capabilities.allow')),
        chip('deny', t('capabilities.deny')),
      ]),
    );
  }

  Future<void> _save(BuildContext context, CapabilitiesCubit cubit) async {
    final t = context.read<LocaleCubit>().state;
    try {
      await cubit.save();
      if (!context.mounted) return;
      gToast(context, t('settings.saved'));
      Navigator.of(context).pop(true);
    } catch (e) {
      if (!context.mounted) return;
      gToast(context, failureText(t, e));
    }
  }

  Future<void> _readOnly(BuildContext context, bool on) async {
    final t = context.read<LocaleCubit>().state;
    try {
      await context.read<CapabilitiesCubit>().setReadOnly(on);
      if (context.mounted) gToast(context, t('settings.saved'));
    } catch (e) {
      if (context.mounted) gToast(context, failureText(t, e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    return BlocProvider(
      create: (context) => CapabilitiesCubit(context.read<AdminRepository>(), context.read<ProfileRepository>(), userId: '${user['id']}', roleCodes: (user['roleCodes'] as List?) ?? const []),
      child: BlocBuilder<CapabilitiesCubit, CapabilitiesState>(
        builder: (context, state) {
          final cubit = context.read<CapabilitiesCubit>();
          final areas = <String, List<Map<String, dynamic>>>{};
          for (final c in state.caps) {
            if (c['key'] == CapabilitiesCubit.specific) continue;
            areas.putIfAbsent('${c['area']}', () => []).add(c);
          }
          return Scaffold(
            appBar: adminBar(t, context),
            body: state.loading
                ? Center(child: state.error == null ? const FlowLoading(size: 64) : Text(failureText(t, state.error!), style: flowText(Tk.tSm, color: Palette.muted)))
                : ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
                    Text(t('capabilities.title').replaceAll('{name}', '${user['fullName']}'), style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.2)),
                    const SizedBox(height: Tk.s2),
                    Text(t('capabilities.note'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
                    const SizedBox(height: Tk.s4),
                    FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [const Icon(LucideIcons.factory, size: 16), const SizedBox(width: Tk.s2), Expanded(child: Text(t('capabilities.scope'), style: flowText(Tk.tSm, w: FontWeight.w600)))]),
                      DropdownButton<String>(
                        isExpanded: true,
                        value: state.scope,
                        items: [
                          DropdownMenuItem(value: CapabilitiesCubit.global, child: Text(t('allFactories'))),
                          for (final si in state.sites) DropdownMenuItem(value: '${si['id']}', child: Text('${si['code']} · ${t.isAr ? si['nameAr'] : si['nameEn']}')),
                        ],
                        onChanged: (v) => cubit.setScope(v ?? CapabilitiesCubit.global),
                      ),
                      const SizedBox(height: Tk.s3),
                      Row(children: [const Icon(LucideIcons.clock, size: 16), const SizedBox(width: Tk.s2), Expanded(child: Text(t('capabilities.expiry'), style: flowText(Tk.tSm, w: FontWeight.w600)))]),
                      const SizedBox(height: Tk.s2),
                      Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
                        for (final d in CapabilitiesCubit.durations.keys)
                          ChoiceChip(label: Text(t('g.dur.$d')), selected: state.dur == d, onSelected: (_) => cubit.setDur(d)),
                      ]),
                    ])),
                    for (final area in areas.entries) ...[
                      Padding(padding: const EdgeInsets.only(top: Tk.s5, bottom: Tk.s2), child: Row(children: [
                        Icon(_areaIcon(area.key), size: 16, color: Palette.muted),
                        const SizedBox(width: Tk.s2),
                        Expanded(child: Text(t('capabilities.area.${area.key}'), style: flowText(Tk.tSm, w: FontWeight.w600, color: Palette.muted))),
                      ])),
                      for (final c in area.value)
                        Padding(
                          padding: const EdgeInsets.only(bottom: Tk.s2),
                          child: FlowCard(
                            padding: const EdgeInsets.all(Tk.s4),
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(t('capabilities.name.${c['key']}'), style: flowText(Tk.tSm, w: FontWeight.w600)),
                              const SizedBox(height: Tk.s3),
                              _seg(context, t, cubit, state, c),
                            ]),
                          ),
                        ),
                      if (area.key == 'visibility' && state.deptList.isNotEmpty)
                        FlowCard(
                          padding: const EdgeInsets.all(Tk.s4),
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [const Icon(LucideIcons.building2, size: 16), const SizedBox(width: Tk.s2), Expanded(child: Text(t('capabilities.departments'), style: flowText(Tk.tSm, w: FontWeight.w600)))]),
                            const SizedBox(height: Tk.s3),
                            Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [
                              for (final d in state.deptList)
                                FilterChip(
                                  label: Text('${t.isAr ? d['nameAr'] : d['nameEn']}'),
                                  selected: state.depts.contains('${d['id']}'),
                                  onSelected: (v) => cubit.setDept('${d['id']}', v),
                                ),
                            ]),
                          ]),
                        ),
                    ],
                    const SizedBox(height: Tk.s5),
                    FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [const Icon(LucideIcons.lock, size: 16), const SizedBox(width: Tk.s2), Expanded(child: Text(t('capabilities.readOnly'), style: flowText(Tk.tSm, w: FontWeight.w600)))]),
                      const SizedBox(height: Tk.s2),
                      Text(t('capabilities.readOnlyHint'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5)),
                      const SizedBox(height: Tk.s2),
                      Wrap(spacing: Tk.s2, children: [
                        OutlinedButton(onPressed: () => _readOnly(context, true), child: Text(t('capabilities.readOnlyOn'))),
                        OutlinedButton(onPressed: () => _readOnly(context, false), child: Text(t('capabilities.readOnlyOff'))),
                      ]),
                    ])),
                    const SizedBox(height: Tk.s4),
                    FilledButton(onPressed: state.saving ? null : () => _save(context, cubit), child: Text(t('save'))),
                  ]),
          );
        },
      ),
    );
  }
}
