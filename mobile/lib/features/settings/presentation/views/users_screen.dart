import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/config/app_config.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/capabilities_screen.dart';
import 'package:flow_mobile/features/settings/presentation/widgets/admin_chrome.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';

/// Users: create people, edit their roles and factories. admin.userRoles only.
/// Administrator-grant-only roles are offered only to an account holding users.delete,
/// the same catalogue-flag rule the web applies — never a hardcoded role list, so a
/// role flagged in settings is hidden here without an app release.
class UsersScreen extends StatelessWidget {
  const UsersScreen({super.key, required this.roleCatalog, this.roleDetails = const [], this.eff = const {}, this.myId});
  final Map<String, dynamic> eff;
  final String? myId;
  final List<String> roleCatalog;

  /// The catalogue rows behind [roleCatalog] (code + flags) from /me; empty in tests
  /// and offline, where the seeded fallback flags answer instead.
  final List<Map<String, dynamic>> roleDetails;

  Future<void> _account(BuildContext context, Map<String, dynamic> u, String kind) async {
    final t = context.read<LocaleCubit>().state;
    final name = Strings.iso('${u['fullName']}');
    final icon = switch (kind) { 'suspend' => LucideIcons.userX, 'reactivate' => LucideIcons.userCheck, 'reset' => LucideIcons.keyRound, _ => LucideIcons.logOut };
    final users = context.read<UsersCubit>();
    if (!await confirmDialog(context, t, icon: icon, title: t('g.confirm.$kind').replaceAll('{name}', name), body: t('g.confirmBody.$kind'), danger: kind != 'reactivate')) return;
    try {
      String? temp;
      if (kind == 'suspend' || kind == 'reactivate') {
        await users.setUserStatus('${u['id']}', active: kind != 'suspend');
      } else if (kind == 'reset') {
        temp = await users.resetPassword('${u['id']}');
      } else {
        await users.endUserSessions('${u['id']}');
      }
      if (!context.mounted) return;
      users.reload();
      if (temp != null) {
        await showDialog<void>(context: context, builder: (c) => AlertDialog(
          title: Row(children: [const Icon(LucideIcons.keyRound, size: 18), const SizedBox(width: Tk.s2), Expanded(child: Text(t('g.tempPasswordTitle'), style: flowText(Tk.tLg, w: FontWeight.w600)))]),
          content: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('g.tempPasswordNote'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s3),
            SelectableText(temp!, textDirection: TextDirection.ltr, style: flowText(Tk.tLg, w: FontWeight.w600)),
          ])),
          actions: [FilledButton(onPressed: () => Navigator.pop(c), child: Text(t('g.done')))],
        ));
      } else {
        gToast(context, t('settings.saved'));
      }
    } catch (e) {
      if (context.mounted) gToast(context, failureText(t, e));
    }
  }

  Future<void> _open(BuildContext context, Widget sheet) async {
    final users = context.read<UsersCubit>();
    final ok = await showModalBottomSheet<bool>(context: context, isScrollControlled: true, backgroundColor: Palette.surface, builder: (_) => sheet);
    if (ok == true) users.reload();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.read<LocaleCubit>().state;
    final details = roleDetails.isNotEmpty ? roleDetails : AppConfig.fallbackRoleDetails;
    final grantOnly = {for (final r in details) if (r['adminGrantOnly'] == true) '${r['code']}'};
    final roles = roleCatalog.where((r) => eff['users.delete'] == true || !grantOnly.contains(r)).toList();
    return BlocProvider(
      create: (context) => UsersCubit(context.read<AdminRepository>(), includeDisabled: eff['users.suspend'] == true),
      child: Scaffold(
        appBar: adminBar(t, context),
        body: BlocBuilder<UsersCubit, ResourceState<List<JsonMap>>>(
          builder: (context, state) {
            final users = state is ResourceLoaded<List<JsonMap>> ? state.data : const <JsonMap>[];
            return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
              adminPageTitle(t, t('settings.usersPageTitle'), t('settings.usersPageSubtitle')),
              const SizedBox(height: Tk.s4),
              if (eff['manageUserRoles'] == true) ...[
                Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(
                  onPressed: () async {
                    final cubit = context.read<UsersCubit>();
                    final sites = await cubit.sites, depts = await cubit.depts;
                    if (!context.mounted) return;
                    _open(context, _UserCreateSheet(roles: roles, sites: sites, depts: depts, cubit: cubit));
                  },
                  child: Text(t('settings.newUser')),
                )),
                const SizedBox(height: Tk.s4),
              ],
              if (state is ResourceLoading<List<JsonMap>>) const FlowCard(child: Center(child: FlowLoading(size: 64)))
              else if (state is ResourceFailed<List<JsonMap>>) FlowFailed(message: failureText(t, state.failure), onRetry: () => context.read<UsersCubit>().reload(), retryLabel: t('retry')),
              for (final u in users)
                Padding(
                  padding: const EdgeInsets.only(bottom: Tk.s3),
                  child: FlowCard(
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Row(children: [
                        Expanded(child: Text('${u['fullName']}', style: flowText(Tk.tMd, w: FontWeight.w600))),
                        if (u['status'] != null) FlowBadge(u['status'] == 'disabled' ? t('g.suspended') : t('g.active'), tone: u['status'] == 'disabled' ? Tone.danger : Tone.success),
                      ]),
                      Text('${u['email']}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.muted)),
                      const SizedBox(height: Tk.s2),
                      Wrap(spacing: Tk.s1, runSpacing: Tk.s1, children: [for (final r in (u['roleCodes'] as List? ?? const [])) FlowBadge(t('roles.$r'), tone: Tone.neutral)]),
                      if (eff['manageUserRoles'] == true)
                        Row(mainAxisAlignment: MainAxisAlignment.end, children: [
                          TextButton(onPressed: () => Navigator.of(context).push(flowRoute((_) => CapabilitiesScreen(user: u))), child: Text(t('capabilities.button'))),
                          TextButton(onPressed: () => _open(context, _RolesSheet(user: u, roles: roles, cubit: context.read<UsersCubit>())), child: Text(t('settings.editRoles'))),
                          TextButton(onPressed: () async { final cubit = context.read<UsersCubit>(); final sites = await cubit.sites; if (!context.mounted) return; _open(context, _UserSitesSheet(user: u, sites: sites, cubit: cubit)); }, child: Text(t('settings.sites'))),
                        ]),
                      if (u['id'] != myId)
                        Wrap(spacing: Tk.s2, runSpacing: Tk.s1, children: [
                          if (eff['users.suspend'] == true) OutlinedButton.icon(onPressed: () => _account(context, u, u['status'] == 'disabled' ? 'reactivate' : 'suspend'), icon: Icon(u['status'] == 'disabled' ? LucideIcons.userCheck : LucideIcons.userX, size: 14), label: Text(u['status'] == 'disabled' ? t('g.reactivate') : t('g.suspend'))),
                          if (eff['users.resetPassword'] == true) OutlinedButton.icon(onPressed: () => _account(context, u, 'reset'), icon: const Icon(LucideIcons.keyRound, size: 14), label: Text(t('g.resetPassword'))),
                          if (eff['security.sessions'] == true) OutlinedButton.icon(onPressed: () => _account(context, u, 'sessions'), icon: const Icon(LucideIcons.logOut, size: 14), label: Text(t('g.endSessions'))),
                        ]),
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

class _RolesSheet extends StatefulWidget {
  const _RolesSheet({required this.user, required this.roles, required this.cubit});
  final Map<String, dynamic> user;
  final List<String> roles;
  final UsersCubit cubit;
  @override
  State<_RolesSheet> createState() => _RolesSheetState();
}

class _RolesSheetState extends State<_RolesSheet> {
  late final Set<String> _sel = {...(widget.user['roleCodes'] as List? ?? const []).cast<String>()};
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('settings.editRolesFor').replaceAll('{name}', '${widget.user['fullName']}'), style: flowText(Tk.tLg, w: FontWeight.w600)),
            for (final r in widget.roles)
              CheckboxListTile(dense: true, contentPadding: EdgeInsets.zero, title: Text(t('roles.$r'), style: flowText(Tk.tSm)), value: _sel.contains(r), onChanged: (v) => setState(() => v == true ? _sel.add(r) : _sel.remove(r))),
            const SizedBox(height: Tk.s3),
            Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
              TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
              FilledButton(
                onPressed: _sel.isEmpty || _busy ? null : () async {
                  setState(() => _busy = true);
                  try {
                    await widget.cubit.setUserRoles('${widget.user['id']}', _sel.toList());
// ignore: use_build_context_synchronously
                    if (!mounted) return; gToast(context, t('settings.saved')); Navigator.of(context).pop(true);
                  } catch (e) {
// ignore: use_build_context_synchronously
                    if (!mounted) return; setState(() => _busy = false); gToast(context, failureText(t, e));
                  }
                },
                child: Text(t('save')),
              ),
            ]),
          ]),
        ),
      );
}

class _UserSitesSheet extends StatefulWidget {
  const _UserSitesSheet({required this.user, required this.sites, required this.cubit});
  final Map<String, dynamic> user;
  final List<Map<String, dynamic>> sites;
  final UsersCubit cubit;
  @override
  State<_UserSitesSheet> createState() => _UserSitesSheetState();
}

class _UserSitesSheetState extends State<_UserSitesSheet> {
  late final Set<String> _sel = {...(widget.user['siteIds'] as List? ?? const []).cast<String>()};
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text('${widget.user['fullName']} · ${t('settings.sites')}', style: flowText(Tk.tLg, w: FontWeight.w600)),
            for (final si in widget.sites)
              CheckboxListTile(dense: true, contentPadding: EdgeInsets.zero, title: Text('${si['code']} · ${t.isAr ? si['nameAr'] : si['nameEn']}', style: flowText(Tk.tSm)), value: _sel.contains('${si['id']}'), onChanged: (v) => setState(() => v == true ? _sel.add('${si['id']}') : _sel.remove('${si['id']}'))),
            const SizedBox(height: Tk.s3),
            Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
              TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
              FilledButton(
                onPressed: _busy ? null : () async {
                  setState(() => _busy = true);
                  try {
                    await widget.cubit.setUserSites('${widget.user['id']}', _sel.toList());
// ignore: use_build_context_synchronously
                    if (!mounted) return; gToast(context, t('settings.saved')); Navigator.of(context).pop(true);
                  } catch (e) {
// ignore: use_build_context_synchronously
                    if (!mounted) return; setState(() => _busy = false); gToast(context, failureText(t, e));
                  }
                },
                child: Text(t('save')),
              ),
            ]),
          ]),
        ),
      );
}

class _UserCreateSheet extends StatefulWidget {
  const _UserCreateSheet({required this.roles, required this.sites, required this.depts, required this.cubit});
  final List<String> roles;
  final List<Map<String, dynamic>> sites;
  final List<Map<String, dynamic>> depts;
  final UsersCubit cubit;
  @override
  State<_UserCreateSheet> createState() => _UserCreateSheetState();
}

class _UserCreateSheetState extends State<_UserCreateSheet> {
  final _name = TextEditingController(), _email = TextEditingController(), _password = TextEditingController();
  final Set<String> _roles = {'standard_user'};
  final Set<String> _sites = {};
  String? _dept;
  bool _busy = false;
  Strings get t => context.read<LocaleCubit>().state;

  bool get _valid => _name.text.trim().length >= 2 && _email.text.trim().contains('@') && _password.text.length >= 8 && _roles.isNotEmpty;

  @override
  Widget build(BuildContext context) => Padding(
        padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
        child: SingleChildScrollView(
          child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(t('settings.createUser'), style: flowText(Tk.tLg, w: FontWeight.w600)),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('account.fullName'), controller: _name, rtlAware: true, onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('account.email'), controller: _email, keyboard: TextInputType.emailAddress, onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            FlowField(label: t('settings.password'), controller: _password, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), hint: t('settings.passwordHint'), onChanged: (_) => setState(() {})),
            const SizedBox(height: Tk.s3),
            Text(t('settings.roles'), style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted)),
            Wrap(spacing: Tk.s2, children: [
              for (final r in widget.roles) FilterChip(label: Text(t('roles.$r')), selected: _roles.contains(r), onSelected: (v) => setState(() => v ? _roles.add(r) : _roles.remove(r))),
            ]),
            const SizedBox(height: Tk.s3),
            Text(t('settings.sites'), style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted)),
            Wrap(spacing: Tk.s2, children: [
              for (final si in widget.sites) FilterChip(label: Text('${si['code']}'), selected: _sites.contains('${si['id']}'), onSelected: (v) => setState(() => v ? _sites.add('${si['id']}') : _sites.remove('${si['id']}'))),
            ]),
            const SizedBox(height: Tk.s3),
            DropdownButton<String?>(
              isExpanded: true,
              value: _dept,
              hint: Text(t('settings.department')),
              items: [for (final d in widget.depts) DropdownMenuItem(value: '${d['id']}', child: Text(t.isAr ? '${d['nameAr']}' : '${d['nameEn']}'))],
              onChanged: (v) => setState(() => _dept = v),
            ),
            const SizedBox(height: Tk.s4),
            Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
              TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
              FilledButton(
                onPressed: !_valid || _busy ? null : () async {
                  setState(() => _busy = true);
                  try {
                    await widget.cubit.createUser({
                      'email': _email.text.trim(),
                      'fullName': _name.text.trim(),
                      'password': _password.text,
                      'roleCodes': _roles.toList(),
                      if (_dept != null) 'departmentId': _dept,
                      if (_sites.isNotEmpty) 'siteIds': _sites.toList(),
                    });
// ignore: use_build_context_synchronously
                    if (!mounted) return; gToast(context, t('settings.saved')); Navigator.of(context).pop(true);
                  } catch (e) {
// ignore: use_build_context_synchronously
                    if (!mounted) return; setState(() => _busy = false); gToast(context, failureText(t, e));
                  }
                },
                child: Text(t('settings.createUser')),
              ),
            ]),
          ]),
        ),
      );
}
