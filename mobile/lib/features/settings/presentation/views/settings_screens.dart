import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/access_requests/presentation/views/access_request_screens.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/account_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/audit_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegation_form_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/notification_prefs_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/views/signature_section.dart';
import 'package:flow_mobile/features/push/push_service.dart';

PreferredSizeWidget _backBar(Strings t, BuildContext context) => FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop()));


/// Account settings, same sections as the web page: profile, what you can do, password and signed-in devices.
class AccountScreen extends StatelessWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => AccountCubit(context.read<ProfileRepository>(), context.read<NoticeCubit>()),
        child: const _AccountView(),
      );
}

class _AccountView extends StatefulWidget {
  const _AccountView();
  @override
  State<_AccountView> createState() => _AccountViewState();
}

class _AccountViewState extends State<_AccountView> {
  final _name = TextEditingController(), _job = TextEditingController(), _phone = TextEditingController();
  final _cur = TextEditingController(), _new = TextEditingController(), _conf = TextEditingController();
  Strings get t => context.read<LocaleCubit>().state;

  /// The profile as the server last sent it, for the unsaved-changes check.
  JsonMap? get _me => context.read<AccountCubit>().state.me;

  Future<void> _uploadPhoto() async {
    final cubit = context.read<AccountCubit>();
    fp.PlatformFile? f;
    try {
      f = await fp.FilePicker.pickFile(type: fp.FileType.image);
    } catch (_) {
      return; // No picker on this platform.
    }
    if (f == null) return;
    await cubit.uploadPhoto(f.name, await f.readAsBytes());
  }

  bool get _dirty => _me != null && (_name.text.trim() != '${_me!['fullName'] ?? ''}' || _job.text.trim() != '${_me!['jobTitle'] ?? ''}' || _phone.text.trim() != '${_me!['phone'] ?? ''}');
  bool get _validName => _name.text.trim().length >= 2;
  bool get _canChange => _cur.text.isNotEmpty && _new.text.length >= 8 && _conf.text == _new.text;

  Future<void> _changePassword() async {
    final ok = await context.read<AccountCubit>().changePassword(_cur.text, _new.text);
    if (ok) { _cur.clear(); _new.clear(); _conf.clear(); }
  }

  String _when(String? iso) => formatTimestamp(iso, fallback: '-', isAr: t.isAr);

  Widget _chips(List<dynamic> items, String empty) => items.isEmpty
      ? Text(empty, style: flowText(Tk.tXs, color: Palette.muted))
      : Wrap(spacing: Tk.s2, runSpacing: Tk.s2, children: [for (final i in items) FlowBadge('$i', tone: Tone.neutral)]);

  Widget _label(String s) => Padding(padding: const EdgeInsets.only(top: Tk.s3, bottom: Tk.s2), child: Text(s, style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted)));

  @override
  Widget build(BuildContext context) => BlocConsumer<AccountCubit, AccountState>(
        listenWhen: (a, b) => !identical(a.me, b.me) && b.me != null,
        listener: (context, state) {
          final me = state.me!;
          _name.text = '${me['fullName'] ?? ''}';
          _job.text = '${me['jobTitle'] ?? ''}';
          _phone.text = '${me['phone'] ?? ''}';
        },
        builder: (context, state) => _page(context, state),
      );

  Widget _page(BuildContext context, AccountState state) {
    final me = state.me;
    final cubit = context.read<AccountCubit>();
    final sessions = state.sessions;
    final avatar = state.avatar;
    final photoBusy = state.photoBusy;
    return Scaffold(
      appBar: _backBar(t, context),
      body: me == null
          ? Center(child: state.failure == null ? const FlowLoading(size: 64) : Text(t(state.failure!.messageKey), style: flowText(Tk.tSm, color: Palette.muted)))
          : ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
              Text(t('account.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
              const SizedBox(height: Tk.s4),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('account.profile'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s3),
                Row(children: [
                  CircleAvatar(radius: 28, backgroundColor: Palette.surfaceHover, backgroundImage: avatar == null ? null : MemoryImage(Uint8List.fromList(avatar)), child: avatar == null ? Text('${me['fullName'] ?? ''}'.trim().isEmpty ? '?' : '${me['fullName']}'.trim()[0].toUpperCase()) : null),
                  const SizedBox(width: Tk.s3),
                  Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Wrap(spacing: Tk.s2, children: [
                      OutlinedButton(onPressed: photoBusy ? null : _uploadPhoto, child: Text(t('account.upload'))),
                      if (me['hasAvatar'] == true) TextButton(onPressed: photoBusy ? null : cubit.removePhoto, child: Text(t('account.removePhoto'))),
                    ]),
                    Text(t('account.photoHint'), style: flowText(Tk.tXs, color: Palette.muted)),
                  ])),
                ]),
                _label(t('account.flowId')),
                Text('${me['publicId'] ?? ''}', textDirection: TextDirection.ltr, style: flowText(Tk.tMd, w: FontWeight.w600)),
                Text(t('account.flowIdHint'), style: flowText(Tk.tXs, color: Palette.muted)),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.fullName'), controller: _name, rtlAware: true, onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s3),
                _label(t('account.email')),
                Text('${me['email'] ?? ''}', textDirection: TextDirection.ltr, style: flowText(Tk.tSm)),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.jobTitle'), controller: _job, rtlAware: true, onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.phone'), controller: _phone, keyboard: TextInputType.phone, onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s4),
                Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(onPressed: _validName && _dirty && !state.saving ? () => cubit.saveProfile(name: _name.text, job: _job.text, phone: _phone.text) : null, child: Text(t('account.saveProfile')))),
              ])),
              const SizedBox(height: Tk.s3),
              const SignatureSection(),
              const SizedBox(height: Tk.s3),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('account.myAccess'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                _label(t('account.roles')),
                _chips(((me['roles'] as List<dynamic>?) ?? const []).map((r) => t('roles.$r')).toList(), t('account.noRoles')),
                _label(t('account.types')),
                _chips((me['typeCodes'] as List<dynamic>?) ?? const [], t('account.noTypes')),
                _label(t('account.sites')),
                _chips(((me['sites'] as List<dynamic>?) ?? const []).map((s) => (s as Map<String, dynamic>)['code'] ?? s['nameEn']).toList(), t('account.noSites')),
                const SizedBox(height: Tk.s3),
                Text(t('account.accessNote'), style: flowText(Tk.tXs, color: Palette.muted, height: 1.5)),
              ])),
              const SizedBox(height: Tk.s3),
              RequestAccessCard(me: me),
              const SizedBox(height: Tk.s3),
              FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('account.security'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s1),
                Text(t('account.securityHint'), style: flowText(Tk.tXs, color: Palette.muted)),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.currentPassword'), controller: _cur, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.newPassword'), controller: _new, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), hint: t('account.passwordHint'), onChanged: (_) => setState(() {})),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('account.confirmPassword'), controller: _conf, obscure: true, showLabel: t('showPassword'), hideLabel: t('hidePassword'), onChanged: (_) => setState(() {})),
                if (_conf.text.isNotEmpty && _conf.text != _new.text) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('account.passwordMismatch'), style: flowText(Tk.tXs, color: Palette.danger))),
                const SizedBox(height: Tk.s4),
                Align(alignment: AlignmentDirectional.centerStart, child: FilledButton(onPressed: _canChange && !state.changing ? _changePassword : null, child: Text(t('account.changePassword')))),
                _label(t('account.sessions')),
                Text(t('account.sessionsHint'), style: flowText(Tk.tXs, color: Palette.muted)),
                const SizedBox(height: Tk.s2),
                for (final s in sessions)
                  Padding(
                    padding: const EdgeInsets.only(top: Tk.s2),
                    child: Row(children: [
                      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text(s['current'] == true ? t('account.thisDevice') : t('account.sessions'), style: flowText(Tk.tSm, w: FontWeight.w500)),
                        Text('${t('account.startedAt')}: ${_when(s['startedAt'] as String?)}', style: flowText(Tk.tXs, color: Palette.muted)),
                        Text('${t('account.lastActive')}: ${_when(s['lastActiveAt'] as String?)}', style: flowText(Tk.tXs, color: Palette.muted)),
                      ])),
                      if (s['current'] != true) TextButton(onPressed: () => cubit.endSession('${s['id']}'), child: Text(t('account.endSession'))),
                    ]),
                  ),
                if (sessions.where((s) => s['current'] != true).isEmpty) Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text(t('account.noOtherSessions'), style: flowText(Tk.tXs, color: Palette.muted)))
                else Align(alignment: AlignmentDirectional.centerStart, child: TextButton(onPressed: () => cubit.endSession(null), child: Text(t('account.endOthers')))),
              ])),
            ]),
    );
  }
}

const _events = ['awaiting_action', 'approved', 'at_purchasing', 'returned', 'return_to_relay', 'paid', 'purchased', 'cancelled', 'chat_message', 'dm_message', 'delegation_started', 'access_granted', 'access_request_submitted', 'access_request_approved', 'access_request_rejected', 'step_reminder', 'step_escalated', 'draft_created_for_you', 'document_forwarded', 'document_reassigned', 'break_glass', 'announcement', 'delegation_requested', 'paper_transferred', 'document_created', 'cycle_created', 'resubmit_due_soon', 'resubmit_overdue', 'paper_spawned', 'automation_notify', 'automation_run_failed'];

/// Which events land in the notifications list. Every event the system can emit, same list as the web page, saved one tap at a time.
class NotificationPrefsScreen extends StatelessWidget {
  const NotificationPrefsScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => NotificationPrefsCubit(context.read<ProfileRepository>(), context.read<NoticeCubit>()),
        child: const _NotificationPrefsView(),
      );
}

class _NotificationPrefsView extends StatelessWidget {
  const _NotificationPrefsView();

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<NotificationPrefsCubit>();
    return BlocBuilder<NotificationPrefsCubit, ResourceState<Set<String>>>(
      builder: (context, state) {
        final muted = state is ResourceLoaded<Set<String>> ? state.data : null;
        return Scaffold(
          appBar: _backBar(t, context),
          body: muted == null
              ? Center(child: state is! ResourceFailed<Set<String>> ? const FlowLoading(size: 64) : Text(state.failure.sentence(t), style: flowText(Tk.tSm, color: Palette.muted)))
              : ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
                  Text(t('notifprefs.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
                  const SizedBox(height: Tk.s2),
                  Text(t('notifprefs.subtitle'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
                  const SizedBox(height: Tk.s4),
                  const _PushCard(),
                  const SizedBox(height: Tk.s3),
                  FlowCard(
                    padding: const EdgeInsets.symmetric(horizontal: Tk.s4, vertical: Tk.s2),
                    child: Column(children: [
                      for (final e in _events)
                        Row(children: [
                          Expanded(child: Text(t('notifprefs.event.$e'), style: flowText(Tk.tSm))),
                          Text(muted.contains(e) ? t('notifprefs.off') : t('notifprefs.on'), style: flowText(Tk.tXs, color: Palette.muted)),
                          Switch(value: !muted.contains(e), onChanged: (on) => cubit.toggle(e, !on)),
                        ]),
                    ]),
                  ),
                ]),
        );
      },
    );
  }
}

/// Outside-app phone notifications (Android FCM): the explicit opt-in for
/// this device, its honest status, and a test send. The switch registers
/// or unregisters this phone's token for the signed-in account; when
/// Firebase or the server is not set up yet, the status says which.
class _PushCard extends StatefulWidget {
  const _PushCard();

  @override
  State<_PushCard> createState() => _PushCardState();
}

class _PushCardState extends State<_PushCard> {
  bool _testing = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) context.read<PushService>().refresh();
    });
  }

  Future<void> _test(PushService push) async {
    final notice = context.read<NoticeCubit>();
    setState(() => _testing = true);
    try {
      await push.sendTest();
      notice.show('push.testSent');
    } catch (e) {
      notice.fail(e);
    } finally {
      if (mounted) setState(() => _testing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    final push = context.read<PushService>();
    return ValueListenableBuilder<PushState>(
      valueListenable: push.state,
      builder: (context, state, _) {
        final on = state.phase == PushPhase.enabled ||
            state.phase == PushPhase.serverNotConfigured ||
            state.phase == PushPhase.permissionDenied;
        return FlowCard(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text(t('push.title'), style: flowText(Tk.tMd, w: FontWeight.w600))),
              Switch(
                value: on,
                onChanged: state.busy
                    ? null
                    : (value) => value ? push.enable(t.code) : push.disable(),
              ),
            ]),
            Text(t('push.body'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s2),
            Text(t('push.status.${state.phase.name}'),
                style: flowText(Tk.tXs, color: Palette.muted, height: 1.5)),
            if (state.phase == PushPhase.enabled) ...[
              const SizedBox(height: Tk.s3),
              Align(
                alignment: AlignmentDirectional.centerStart,
                child: OutlinedButton.icon(
                  onPressed: _testing ? null : () => _test(push),
                  icon: const Icon(LucideIcons.send, size: 16),
                  label: Text(t('push.test')),
                ),
              ),
            ],
          ]),
        );
      },
    );
  }
}

/// Read-only audit log, for accounts that hold the audit capability. The server enforces it and scopes rows to visible factories.
class AuditScreen extends StatelessWidget {
  const AuditScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => AuditCubit(context.read<CollaborationRepository>()),
        child: const _AuditView(),
      );
}

class _AuditView extends StatefulWidget {
  const _AuditView();
  @override
  State<_AuditView> createState() => _AuditViewState();
}

class _AuditViewState extends State<_AuditView> {
  final _doc = TextEditingController();
  Strings get t => context.read<LocaleCubit>().state;

  String _name(String prefix, String key) {
    final v = t('$prefix.$key');
    return v == '$prefix.$key' ? key : v;
  }

  /// The audit log is the one place a second matters: two events can share a minute, and the log is
  /// what people read to tell which came first. Everywhere else the clock stops at the minute.
  String _when(String iso) => formatTimestamp(iso, isAr: t.isAr, seconds: true);

  @override
  Widget build(BuildContext context) => BlocBuilder<AuditCubit, AuditState>(builder: (context, state) => _page(context, state));

  Widget _page(BuildContext context, AuditState state) {
    final cubit = context.read<AuditCubit>();
    final rows = state.rows;
    return Scaffold(
      appBar: _backBar(t, context),
      body: ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
        Text(t('audit.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
        const SizedBox(height: Tk.s2),
        Text(t('audit.subtitle'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
        const SizedBox(height: Tk.s4),
        FlowField(label: t('audit.docFilter'), controller: _doc, onSubmitted: (_) => cubit.more(document: _doc.text, reset: true)),
        const SizedBox(height: Tk.s4),
        if (state.failure != null) FlowCard(child: Text(t(state.failure!.messageKey), style: flowText(Tk.tSm, color: Palette.muted))),
        if (!state.loading && state.failure == null && rows.isEmpty) FlowEmpty(t('audit.empty')),
        for (final r in rows)
          Padding(
            padding: const EdgeInsets.only(bottom: Tk.s3),
            child: FlowCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text('${_name('audit.action', '${r['action']}')} · ${_name('audit.entity', '${r['entity']}')}', style: flowText(Tk.tSm, w: FontWeight.w600)),
                const SizedBox(height: Tk.s1),
                Text(r['actorName'] == null ? t('audit.system') : '${r['actorName']}', style: flowText(Tk.tXs, color: Palette.muted)),
                if (r['documentNumber'] != null) Text('${r['documentNumber']}', textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.muted)),
                Text(_when('${r['at']}'), textDirection: TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.subtle)),
              ]),
            ),
          ),
        if (state.loading) const FlowCard(child: Center(child: FlowLoading(size: 64))),
        if (!state.loading && rows.length < state.total) Align(alignment: AlignmentDirectional.centerStart, child: TextButton(onPressed: () => cubit.more(document: _doc.text), child: Text(t('audit.more')))),
      ]),
    );
  }
}

/// Delegations: who approves for whom, and when. Gated on admin.delegations; the delegate list is the same contact list the inbox uses.
class DelegationsScreen extends StatelessWidget {
  const DelegationsScreen({super.key, required this.myId, this.myName = '', this.canManage = true});
  final bool canManage;
  final String? myId;
  final String myName;

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => DelegationsCubit(context.read<CollaborationRepository>(), context.read<NoticeCubit>(), canManage: canManage),
        child: _DelegationsView(screen: this),
      );
}

class _DelegationsView extends StatelessWidget {
  const _DelegationsView({required this.screen});
  final DelegationsScreen screen;

  String _when(BuildContext context, String iso) =>
      formatTimestamp(iso, isAr: context.read<LocaleCubit>().state.isAr);

  Future<void> _create(BuildContext context) async {
    final cubit = context.read<DelegationsCubit>();
    final contacts = await cubit.contacts();
    if (contacts == null || !context.mounted) return;
    final ok = await showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Palette.surface,
      builder: (_) => _DelegationSheet(contacts: contacts, myId: screen.myId, myName: screen.myName),
    );
    if (ok == true) cubit.reload();
  }

  @override
  Widget build(BuildContext context) {
    final now = DateTime.now();
    final t = context.watch<LocaleCubit>().state;
    final cubit = context.read<DelegationsCubit>();
    return Scaffold(
      appBar: _backBar(t, context),
      body: BlocBuilder<DelegationsCubit, ResourceState<List<JsonMap>>>(
        builder: (context, state) {
          final items = state is ResourceLoaded<List<JsonMap>> ? state.data : const <JsonMap>[];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('delegation.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('delegation.subtitle'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            Align(alignment: AlignmentDirectional.centerStart, child: screen.canManage ? FilledButton(onPressed: () => _create(context), child: Text(t('delegation.new'))) : FilledButton.icon(onPressed: () => delegationRequest(context), icon: const Icon(LucideIcons.userCheck, size: 16), label: Text(t('g.requestDelegation')))),
            const SizedBox(height: Tk.s4),
            if (state is ResourceLoading<List<JsonMap>>) const FlowCard(child: Center(child: FlowLoading(size: 64)))
            else if (state is ResourceFailed<List<JsonMap>>) FlowFailed(message: state.failure.sentence(t), onRetry: () => context.read<DelegationsCubit>().reload(), retryLabel: t('retry')),
            for (final d in items)
              Padding(
                padding: const EdgeInsets.only(bottom: Tk.s3),
                child: FlowCard(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Row(children: [
                      // Two names with an arrow between them, and both names are usually Latin even on an
                      // Arabic screen. Laid out left to right, an Arabic reader takes the rightmost name
                      // first and reads the delegation backwards. The row follows the reader's direction,
                      // and each name is its own run so a Latin name keeps its own order inside it.
                      Expanded(child: Row(textDirection: t.isAr ? TextDirection.rtl : TextDirection.ltr, children: [
                        Flexible(child: Text('${d['delegatorName']}', textDirection: t.isAr ? TextDirection.rtl : TextDirection.ltr, style: flowText(Tk.tMd, w: FontWeight.w600))),
                        Text(t.isAr ? ' ← ' : ' → ', style: flowText(Tk.tMd, color: Palette.muted)),
                        Flexible(child: Text('${d['delegateName']}', textDirection: t.isAr ? TextDirection.rtl : TextDirection.ltr, style: flowText(Tk.tMd, w: FontWeight.w600))),
                      ])),
                      Builder(builder: (_) {
                        final s = DateTime.tryParse('${d['startsAt']}'), e = DateTime.tryParse('${d['endsAt']}');
                        final active = s != null && e != null && !s.isAfter(now) && now.isBefore(e);
                        return FlowBadge(active ? t('active') : t('delegation.inactive'), tone: active ? Tone.success : Tone.neutral);
                      }),
                    ]),
                    const SizedBox(height: Tk.s1),
                    // Two dates in one string, with an arrow between them, is a bidi trap: the arrow is a
                    // neutral between two number runs, so it resolves to right-to-left and the whole line
                    // reverses - the end date lands where the start date belongs. Each date is its own
                    // left-to-right run inside a left-to-right row, which is how the web isolates them, so
                    // the start stays on the left and the arrow points at the end.
                    // The pair follows the reader's direction, which is what the web does: in Arabic the
                    // start date is the rightmost thing in the cell, so an Arabic reader meets it first and
                    // the end date last. Each date keeps its own language's direction too, so its own parts
                    // stay in order - day, then the clock, then ص or م.
                    Row(mainAxisSize: MainAxisSize.min, textDirection: t.isAr ? TextDirection.rtl : TextDirection.ltr, children: [
                      Text(_when(context, '${d['startsAt']}'), textDirection: t.isAr ? TextDirection.rtl : TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.muted)),
                      // A directional glyph points the way the reader travels, so it mirrors in Arabic.
                      Text(t.isAr ? ' ← ' : ' → ', style: flowText(Tk.tXs, color: Palette.muted)),
                      Text(_when(context, '${d['endsAt']}'), textDirection: t.isAr ? TextDirection.rtl : TextDirection.ltr, style: flowText(Tk.tXs, color: Palette.muted)),
                    ]),
                    Align(alignment: AlignmentDirectional.centerEnd, child: TextButton(onPressed: () => cubit.delete('${d['id']}'), child: Text(t('delete')))),
                  ]),
                ),
              ),
          ]);
        },
      ),
    );
  }
}

class _DelegationSheet extends StatelessWidget {
  const _DelegationSheet({required this.contacts, required this.myId, required this.myName});
  final List<Map<String, dynamic>> contacts;
  final String? myId;
  final String myName;
  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => DelegationFormCubit(context.read<CollaborationRepository>(), context.read<NoticeCubit>()),
        child: _DelegationForm(contacts: contacts, myId: myId, myName: myName),
      );
}

class _DelegationForm extends StatefulWidget {
  const _DelegationForm({required this.contacts, required this.myId, required this.myName});
  final List<Map<String, dynamic>> contacts;
  final String? myId;
  final String myName;
  @override
  State<_DelegationForm> createState() => _DelegationFormState();
}

class _DelegationFormState extends State<_DelegationForm> {
  String? _delegate;
  String? _delegator; // null means myself
  DateTime? _start, _end;
  Strings get t => context.read<LocaleCubit>().state;

  Future<DateTime?> _pick(DateTime? initial) async {
    final now = DateTime.now();
    final d = await showDatePicker(context: context, initialDate: initial ?? now, firstDate: now.subtract(const Duration(days: 1)), lastDate: now.add(const Duration(days: 3650)));
    if (d == null || !mounted) return null;
    final tm = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(initial ?? now));
    if (tm == null) return null;
    return DateTime(d.year, d.month, d.day, tm.hour, tm.minute);
  }

  String _fmt(DateTime? d) => d == null ? '-' : formatDateTime(d, isAr: t.isAr);

  bool get _valid => _delegate != null && _start != null && _end != null && _end!.isAfter(_start!);

  Future<void> _save() async {
    final ok = await context.read<DelegationFormCubit>().save(delegateId: _delegate!, delegatorId: _delegator, start: _start!, end: _end!);
    if (ok && mounted) Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final form = context.watch<DelegationFormCubit>().state;
    final people = widget.contacts.where((c) => c['id'] != (_delegator ?? widget.myId)).toList();
    return Padding(
      padding: EdgeInsets.fromLTRB(Tk.s4, Tk.s4, Tk.s4, MediaQuery.of(context).viewInsets.bottom + Tk.s4),
      child: SingleChildScrollView(
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(t('delegation.new'), style: flowText(Tk.tLg, w: FontWeight.w600)),
          const SizedBox(height: Tk.s3),
          if (form.users.isNotEmpty) ...[
            Text(t('delegation.delegator'), style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted)),
            const SizedBox(height: Tk.s2),
            DropdownButton<String?>(
              isExpanded: true,
              value: _delegator,
              items: [DropdownMenuItem(value: null, child: Text(t('delegation.myself').replaceAll('{name}', widget.myName))), for (final u in form.users.where((u) => u['id'] != widget.myId)) DropdownMenuItem(value: '${u['id']}', child: Text('${u['fullName']}'))],
              onChanged: (v) => setState(() => _delegator = v),
            ),
            const SizedBox(height: Tk.s3),
          ],
          Text(t('delegation.delegate'), style: flowText(Tk.tSm, w: FontWeight.w500, color: Palette.muted)),
          const SizedBox(height: Tk.s2),
          DropdownButton<String>(
            isExpanded: true,
            value: _delegate,
            hint: Text(t('delegation.chooseDelegate')),
            items: [for (final c in people) DropdownMenuItem(value: '${c['id']}', child: Text('${c['full_name']}'))],
            onChanged: (v) => setState(() => _delegate = v),
          ),
          const SizedBox(height: Tk.s3),
          OutlinedButton(onPressed: () async { final d = await _pick(_start); if (d != null) setState(() => _start = d); }, child: Text('${t('delegation.startsAt')}: ${_fmt(_start)}')),
          const SizedBox(height: Tk.s2),
          OutlinedButton(onPressed: () async { final d = await _pick(_end ?? _start); if (d != null) setState(() => _end = d); }, child: Text('${t('delegation.endsAt')}: ${_fmt(_end)}')),
          const SizedBox(height: Tk.s4),
          Wrap(alignment: WrapAlignment.spaceBetween, spacing: Tk.s2, runSpacing: Tk.s2, children: [
            TextButton(onPressed: () => Navigator.of(context).pop(false), child: Text(t('cancel'))),
            FilledButton(onPressed: _valid && !form.busy ? _save : null, child: Text(t('delegation.create'))),
          ]),
        ]),
      ),
    );
  }
}
