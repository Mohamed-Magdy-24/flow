import 'package:material_ui/material_ui.dart';

import 'package:lucide_icons_flutter/lucide_icons.dart';

import 'api.dart';
import 'strings.dart';
import 'theme.dart';

class Session {
  Session(this.api, this.strings, this.onLanguage, this.onSignedOut);
  final ApiClient api;
  final Strings strings;
  final VoidCallback onLanguage;
  final VoidCallback onSignedOut;
}

/// The sentence a person reads when a request failed. Each cause has its own text.
String failureText(Strings t, Object error) => switch (failureKind(error)) {
      FailureKind.rateLimited => t('rateLimited'),
      FailureKind.sessionEnded => t('sessionEnded'),
      FailureKind.serverProblem => t('serverProblem'),
      FailureKind.network => t('network'),
      FailureKind.other => t('failed'),
    };

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.api, required this.strings, required this.onLanguage, required this.onSignedIn});
  final ApiClient api;
  final Strings strings;
  final VoidCallback onLanguage;
  final VoidCallback onSignedIn;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _server = TextEditingController();
  final _name = TextEditingController();
  final _position = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  bool _register = false;
  String? _error;
  List<dynamic> _departments = const [];
  String? _factory;
  String? _departmentId;

  Future<void> _loadDepartments() async {
    try {
      final list = await widget.api.registrationDepartments(_server.text);
      if (mounted) setState(() => _departments = list);
    } catch (e) {
      if (mounted) setState(() => _error = failureText(widget.strings, e));
    }
  }

  /// A refused sign-in (wrong password, locked account) reads as wrong email or password. A rate limit or server problem never does.
  String _signInError(Object e) {
    final kind = failureKind(e);
    final refused = kind == FailureKind.sessionEnded || kind == FailureKind.other;
    return refused ? widget.strings('invalidLogin') : failureText(widget.strings, e);
  }

  String _registerError(Object e) => e is ApiException && e.status == 409 ? widget.strings('exists') : failureText(widget.strings, e);

  void _toggleMode() {
    setState(() { _register = !_register; _error = null; });
    if (_register && _departments.isEmpty && (compiledApiUrl.isNotEmpty || _server.text.trim().isNotEmpty)) _loadDepartments();
  }

  Future<void> _submit() async {
    final t = widget.strings;
    if (_register) {
      if (_name.text.trim().length < 2 || _email.text.trim().isEmpty || _departmentId == null || _position.text.trim().isEmpty) { setState(() => _error = t('fieldsRequired')); return; }
      if (_password.text.length < 8) { setState(() => _error = t('weak')); return; }
      if (_password.text != _confirm.text) { setState(() => _error = t('mismatch')); return; }
    }
    setState(() { _busy = true; _error = null; });
    try {
      if (_register) {
        await widget.api.register(_server.text, fullName: _name.text.trim(), email: _email.text.trim(), password: _password.text, departmentId: _departmentId!, jobTitle: _position.text);
      } else {
        await widget.api.login(_server.text, _email.text.trim(), _password.text);
      }
      widget.onSignedIn();
    } catch (e) {
      setState(() => _error = _register ? _registerError(e) : _signInError(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.strings;
    List<String> factories() => <String>{for (final d in _departments) (d as Map<String, dynamic>)['siteCode'] as String}.toList()..sort();
    List<dynamic> deps() => [for (final d in _departments) if ((d as Map<String, dynamic>)['siteCode'] == _factory) d];
    String depName(dynamic d) => (t.isAr ? d['nameAr'] : d['nameEn']) as String;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(Tk.s4),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 416),
              child: PageIn(
                child: FlowCard(
                  padding: const EdgeInsets.all(Tk.s8),
                  child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    const Center(child: FlowLogo(size: 56)),
                    const SizedBox(height: Tk.s3),
                    Text(t(_register ? 'regTitle' : 'title'), textAlign: TextAlign.center, style: flowText(Tk.tXl, w: FontWeight.w600, letter: -0.48)),
                    const SizedBox(height: Tk.s2),
                    Text(t(_register ? 'regNote' : 'tagline'), textAlign: TextAlign.center, style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
                    const SizedBox(height: Tk.s5),
                    if (compiledApiUrl.isEmpty) ...[
                      FlowField(label: t('server'), controller: _server, hint: t('serverHint'), keyboard: TextInputType.url),
                      const SizedBox(height: Tk.s4),
                    ],
                    if (_register) ...[
                      FlowField(label: t('fullName'), controller: _name, keyboard: TextInputType.name, rtlAware: true),
                      const SizedBox(height: Tk.s4),
                      FlowPicker(label: t('factory'), placeholder: t('factoryPick'), value: _factory, options: () => {for (final f in factories()) f: f}, onBeforeOpen: _loadDepartments, onChanged: (v) => setState(() { _factory = v; _departmentId = null; })),
                      const SizedBox(height: Tk.s4),
                      FlowPicker(label: t('department'), placeholder: t('departmentPick'), value: _departmentId, options: () => {for (final d in deps()) d['id'] as String: depName(d)}, onChanged: (v) => setState(() => _departmentId = v)),
                      const SizedBox(height: Tk.s4),
                      FlowField(label: t('position'), controller: _position, rtlAware: true),
                      const SizedBox(height: Tk.s4),
                    ],
                    FlowField(label: t('email'), controller: _email, keyboard: TextInputType.emailAddress),
                    const SizedBox(height: Tk.s4),
                    FlowField(label: t('password'), controller: _password, obscure: true, onSubmitted: _register ? null : (_) => _submit()),
                    if (_register) ...[
                      const SizedBox(height: Tk.s4),
                      FlowField(label: t('confirmPassword'), controller: _confirm, obscure: true, onSubmitted: (_) => _submit()),
                    ],
                    if (_error != null) Padding(padding: const EdgeInsets.only(top: Tk.s3), child: Text(_error!, style: flowText(Tk.tXs, color: Tk.danger))),
                    const SizedBox(height: Tk.s4),
                    DecoratedBox(
                      decoration: BoxDecoration(borderRadius: BorderRadius.circular(Tk.rMd), boxShadow: _busy ? null : Tk.shadowPill),
                      child: FilledButton(onPressed: _busy ? null : _submit, child: _busy ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Tk.inverseText)) : Text(t(_register ? 'regSubmit' : 'signIn'))),
                    ),
                    const SizedBox(height: Tk.s3),
                    Center(child: TextButton(onPressed: _toggleMode, child: Text(t(_register ? 'haveAccount' : 'newHere')))),
                    Center(child: TextButton(onPressed: widget.onLanguage, child: Text(t('language')))),
                  ]),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class DocumentsScreen extends StatefulWidget {
  const DocumentsScreen({super.key, required this.session});
  final Session session;
  @override
  State<DocumentsScreen> createState() => _DocumentsScreenState();
}

class _DocumentsScreenState extends State<DocumentsScreen> {
  late Future<List<dynamic>> _items = _load();
  Future<List<dynamic>> _load() async => (await widget.session.api.getMap('/documents?scope=visible'))['items'] as List<dynamic>;
  void _reload() => setState(() => _items = _load());

  @override
  Widget build(BuildContext context) {
    final t = widget.session.strings;
    return Scaffold(
      appBar: FlowTopBar(
        leading: const FlowLogo(size: 36),
        actions: [
          LangPill(label: t('language'), onPressed: widget.session.onLanguage),
          RoundIconButton(icon: LucideIcons.logOut, tooltip: t('signOut'), onPressed: () async { await widget.session.api.logout(); widget.session.onSignedOut(); }),
        ],
      ),
      body: FutureBuilder<List<dynamic>>(
        future: _items,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return ListView(padding: const EdgeInsets.all(Tk.s4), children: [
              for (var i = 0; i < 4; i++) const Padding(padding: EdgeInsets.only(bottom: Tk.s3), child: FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Skeleton(width: 140), SizedBox(height: Tk.s3), Skeleton()]))),
            ]);
          }
          if (snap.hasError) return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)), TextButton(onPressed: _reload, child: Text(t('retry')))]));
          final items = snap.data!;
          return RefreshIndicator(
            color: Tk.inverseBg,
            onRefresh: () async { _reload(); await _items; },
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8),
              children: [
                PageIn(child: Padding(padding: const EdgeInsets.only(bottom: Tk.s4), child: Text(t('documents'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)))),
                if (items.isEmpty) PageIn(child: FlowCard(child: Center(child: Text(t('empty'), style: flowText(Tk.tSm, color: Tk.muted))))),
                for (final raw in items)
                  PageIn(
                    child: Padding(
                      padding: const EdgeInsets.only(bottom: Tk.s3),
                      child: _DocCard(
                        doc: raw as Map<String, dynamic>,
                        t: t,
                        onTap: () => Navigator.of(context).push(flowRoute((_) => DocumentScreen(session: widget.session, id: raw['id'] as String))).then((_) => _reload()),
                      ),
                    ),
                  ),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _DocCard extends StatelessWidget {
  const _DocCard({required this.doc, required this.t, required this.onTap});
  final Map<String, dynamic> doc;
  final Strings t;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final status = doc['status'] as String;
    return FlowCard(
      onTap: onTap,
      child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Expanded(
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(doc['number'] as String, textDirection: TextDirection.ltr, style: flowText(Tk.tMd, w: FontWeight.w600)),
            const SizedBox(height: Tk.s1),
            Text('${doc['summary']}', maxLines: 2, overflow: TextOverflow.ellipsis, style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
            const SizedBox(height: Tk.s3),
            FlowBadge(t(status), tone: statusTone(status)),
          ]),
        ),
        const SizedBox(width: Tk.s3),
        Padding(padding: const EdgeInsets.only(top: 2), child: Icon(t.isAr ? LucideIcons.chevronLeft : LucideIcons.chevronRight, size: 18, color: Tk.subtle)),
      ]),
    );
  }
}

class DocumentScreen extends StatefulWidget {
  const DocumentScreen({super.key, required this.session, required this.id});
  final Session session;
  final String id;
  @override
  State<DocumentScreen> createState() => _DocumentScreenState();
}

class _DocumentScreenState extends State<DocumentScreen> {
  late Future<_Detail> _detail = _load();

  Future<_Detail> _load() async {
    final api = widget.session.api;
    final doc = await api.getMap('/documents/${widget.id}');
    final me = await api.getMap('/me');
    final eff = (me['effective'] as Map<String, dynamic>?) ?? const {};
    Map<String, dynamic>? paper;
    List<dynamic>? trail;
    // Shown only when the account holds the capability; the server enforces it too.
    if (eff['tracking'] == true) {
      try { paper = await api.getMap('/tracking/documents/${widget.id}/paper'); } on ApiException { paper = null; }
      try { trail = (await api.getMap('/tracking/documents/${widget.id}/trail'))['events'] as List<dynamic>; } on ApiException { trail = null; }
    }
    return _Detail(doc, paper, trail);
  }

  Future<void> _approve(Map<String, dynamic> doc) async {
    final t = widget.session.strings;
    final ok = await showDialog<bool>(context: context, builder: (c) => AlertDialog(title: Text(t('approveTitle')), content: Text(t('approveBody')), actions: [TextButton(onPressed: () => Navigator.pop(c, false), child: Text(t('cancel'))), FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(t('confirm')))]));
    if (ok != true) return;
    try {
      await widget.session.api.post('/documents/${widget.id}/approve', {'version': doc['version']});
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t('approved'))));
    } catch (e) {
      final message = e is ApiException && e.status == 409 ? t('changed') : failureText(t, e);
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(message)));
    }
    setState(() => _detail = _load());
  }

  String _holders(List<dynamic> holders, Strings t) => holders
      .map((h) {
        final m = h as Map<String, dynamic>;
        final name = Strings.iso(m['name'] as String);
        final on = m['onBehalfOfName'] as String?;
        return on == null ? name : '$name (${t('onBehalf')} ${Strings.iso(on)})';
      })
      .join(t.isAr ? '، ' : ', ');

  @override
  Widget build(BuildContext context) {
    final t = widget.session.strings;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: 'Back', onPressed: () => Navigator.of(context).maybePop()),
        actions: [LangPill(label: t('language'), onPressed: widget.session.onLanguage)],
      ),
      body: FutureBuilder<_Detail>(
        future: _detail,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return ListView(padding: const EdgeInsets.all(Tk.s4), children: const [FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Skeleton(width: 160, height: 24), SizedBox(height: Tk.s3), Skeleton(), SizedBox(height: Tk.s2), Skeleton(width: 220)]))]);
          }
          if (snap.hasError) return Center(child: Text(failureText(t, snap.error!), style: flowText(Tk.tSm, color: Tk.muted)));
          final d = snap.data!;
          final doc = d.doc;
          final where = doc['where'] as Map<String, dynamic>?;
          final actions = (doc['actions'] as Map<String, dynamic>?) ?? const {};
          final status = doc['status'] as String;
          final cards = <Widget>[
            Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(child: Text(doc['number'] as String, style: flowText(Tk.tXl, w: FontWeight.w600, height: 1.15, letter: -0.48), textDirection: TextDirection.ltr, textAlign: t.isAr ? TextAlign.right : TextAlign.left)),
              FlowBadge(t(status), tone: statusTone(status)),
            ]),
            Padding(padding: const EdgeInsets.only(top: Tk.s2), child: Text('${doc['summary']}', style: flowText(Tk.tSm, color: Tk.muted, height: 1.5))),
            const SizedBox(height: Tk.s4),
            FlowCard(child: Column(children: [
              _Row(t('status'), t(status)),
              _Row(t('amount'), Strings.ltr('${doc['amount']} ${doc['currency']}')),
              _Row(t('creator'), Strings.iso('${doc['creatorName']}')),
              _Row(t('stage'), Strings.ltr('${doc['currentStep']} / ${(doc['workflowSteps'] as List?)?.length ?? ''}')),
            ])),
            if (where != null)
              _Section(t('whereNow'), LucideIcons.mapPin, [
                Text('${t('stageN')} ${where['step']}', style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s1),
                Text((where['holders'] as List).isEmpty ? t('noHolder') : '${t('heldBy')} ${_holders(where['holders'] as List, t)}', style: flowText(Tk.tSm, color: Tk.muted, height: 1.5)),
              ]),
            if (d.paper != null)
              _Section(t('paperTitle'), LucideIcons.fileText, [
                if (d.paper!['holder'] == null && d.paper!['location'] == null) Text(t('paperNone'), style: flowText(Tk.tSm, color: Tk.muted)),
                if (d.paper!['holder'] != null) Text('${t('paperHolder')}: ${Strings.iso(d.paper!['holder'] as String)}', style: flowText(Tk.tSm, height: 1.6)),
                if (d.paper!['location'] != null) Text('${t('paperLocation')}: ${Strings.iso(d.paper!['location'] as String)}', style: flowText(Tk.tSm, height: 1.6)),
              ]),
            if (d.trail != null)
              _Section(t('trail'), LucideIcons.history, [for (final e in d.trail!) Padding(padding: const EdgeInsets.only(bottom: Tk.s1), child: Text('${t('kind.${(e as Map<String, dynamic>)['kind']}')} · ${t('stageN')} ${e['step']}', style: flowText(Tk.tSm, height: 1.5)))]),
            if (actions['approve'] == true)
              Padding(
                padding: const EdgeInsets.only(top: Tk.s4),
                child: DecoratedBox(
                  decoration: BoxDecoration(borderRadius: BorderRadius.circular(Tk.rMd), boxShadow: Tk.shadowPill),
                  child: FilledButton.icon(onPressed: () => _approve(doc), icon: const Icon(LucideIcons.check, size: 16), label: Text(t('approve'))),
                ),
              ),
          ];
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [for (final c in cards) PageIn(child: c)]);
        },
      ),
    );
  }
}

class _Detail {
  _Detail(this.doc, this.paper, this.trail);
  final Map<String, dynamic> doc;
  final Map<String, dynamic>? paper;
  final List<dynamic>? trail;
}

class _Row extends StatelessWidget {
  const _Row(this.label, this.value);
  final String label;
  final String value;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.symmetric(vertical: Tk.s1),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(width: 110, child: Text(label, style: flowText(Tk.tSm, color: Tk.muted))),
          Expanded(child: Text(value, style: flowText(Tk.tSm))),
        ]),
      );
}

class _Section extends StatelessWidget {
  const _Section(this.title, this.icon, this.children);
  final String title;
  final IconData icon;
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: Tk.s4),
        child: SizedBox(
          width: double.infinity,
          child: FlowCard(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [CardTitle(title, icon: icon), ...children])),
        ),
      );
}
