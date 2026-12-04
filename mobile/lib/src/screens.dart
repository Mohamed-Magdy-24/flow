import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'strings.dart';

class Session {
  Session(this.api, this.strings, this.onLanguage, this.onSignedOut);
  final ApiClient api;
  final Strings strings;
  final VoidCallback onLanguage;
  final VoidCallback onSignedOut;
}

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
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  Future<void> _submit() async {
    final t = widget.strings;
    setState(() { _busy = true; _error = null; });
    try {
      await widget.api.login(_server.text, _email.text.trim(), _password.text);
      widget.onSignedIn();
    } on ApiException {
      setState(() => _error = t('invalidLogin'));
    } catch (_) {
      setState(() => _error = t('network'));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = widget.strings;
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                Align(alignment: AlignmentDirectional.centerEnd, child: TextButton(onPressed: widget.onLanguage, child: Text(t('language')))),
                Text(t('appName'), style: Theme.of(context).textTheme.headlineMedium, textAlign: TextAlign.center),
                const SizedBox(height: 24),
                if (compiledApiUrl.isEmpty) ...[
                  TextField(controller: _server, keyboardType: TextInputType.url, textDirection: TextDirection.ltr, decoration: InputDecoration(labelText: t('server'), hintText: t('serverHint'), border: const OutlineInputBorder())),
                  const SizedBox(height: 12),
                ],
                TextField(controller: _email, keyboardType: TextInputType.emailAddress, textDirection: TextDirection.ltr, decoration: InputDecoration(labelText: t('email'), border: const OutlineInputBorder())),
                const SizedBox(height: 12),
                TextField(controller: _password, obscureText: true, textDirection: TextDirection.ltr, onSubmitted: (_) => _submit(), decoration: InputDecoration(labelText: t('password'), border: const OutlineInputBorder())),
                if (_error != null) Padding(padding: const EdgeInsets.only(top: 12), child: Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error))),
                const SizedBox(height: 20),
                FilledButton(onPressed: _busy ? null : _submit, child: _busy ? const SizedBox(height: 18, width: 18, child: CircularProgressIndicator(strokeWidth: 2)) : Text(t('signIn'))),
              ]),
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
      appBar: AppBar(title: Text(t('documents')), actions: [
        TextButton(onPressed: widget.session.onLanguage, child: Text(t('language'))),
        IconButton(tooltip: t('signOut'), icon: const Icon(Icons.logout), onPressed: () async { await widget.session.api.logout(); widget.session.onSignedOut(); }),
      ]),
      body: FutureBuilder<List<dynamic>>(
        future: _items,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
          if (snap.hasError) return Center(child: Column(mainAxisSize: MainAxisSize.min, children: [Text(t('network')), TextButton(onPressed: _reload, child: Text(t('retry')))]));
          final items = snap.data!;
          if (items.isEmpty) return Center(child: Text(t('empty')));
          return RefreshIndicator(
            onRefresh: () async { _reload(); await _items; },
            child: ListView.separated(
              itemCount: items.length,
              separatorBuilder: (_, _) => const Divider(height: 1),
              itemBuilder: (context, i) {
                final d = items[i] as Map<String, dynamic>;
                return ListTile(
                  title: Text(d['number'] as String, textDirection: TextDirection.ltr, textAlign: t.isAr ? TextAlign.right : TextAlign.left),
                  subtitle: Text('${d['summary']}'),
                  trailing: Chip(label: Text(t(d['status'] as String))),
                  onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => DocumentScreen(session: widget.session, id: d['id'] as String))).then((_) => _reload()),
                );
              },
            ),
          );
        },
      ),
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
    } on ApiException catch (e) {
      if (e.status == 409 && mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(t('changed'))));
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
      appBar: AppBar(title: const Text('')),
      body: FutureBuilder<_Detail>(
        future: _detail,
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) return const Center(child: CircularProgressIndicator());
          if (snap.hasError) return Center(child: Text(t('network')));
          final d = snap.data!;
          final doc = d.doc;
          final where = doc['where'] as Map<String, dynamic>?;
          final actions = (doc['actions'] as Map<String, dynamic>?) ?? const {};
          return ListView(padding: const EdgeInsets.all(16), children: [
            Text(doc['number'] as String, style: Theme.of(context).textTheme.headlineSmall, textDirection: TextDirection.ltr, textAlign: t.isAr ? TextAlign.right : TextAlign.left),
            const SizedBox(height: 4),
            Text('${doc['summary']}'),
            const SizedBox(height: 12),
            _Row(t('status'), t(doc['status'] as String)),
            _Row(t('amount'), Strings.ltr('${doc['amount']} ${doc['currency']}')),
            _Row(t('creator'), Strings.iso('${doc['creatorName']}')),
            _Row(t('stage'), Strings.ltr('${doc['currentStep']} / ${(doc['workflowSteps'] as List?)?.length ?? ''}')),
            if (where != null)
              _Section(t('whereNow'), [
                Text('${t('stageN')} ${where['step']}'),
                Text((where['holders'] as List).isEmpty ? t('noHolder') : '${t('heldBy')} ${_holders(where['holders'] as List, t)}'),
              ]),
            if (d.paper != null)
              _Section(t('paperTitle'), [
                if (d.paper!['holder'] == null && d.paper!['location'] == null) Text(t('paperNone')),
                if (d.paper!['holder'] != null) Text('${t('paperHolder')}: ${Strings.iso(d.paper!['holder'] as String)}'),
                if (d.paper!['location'] != null) Text('${t('paperLocation')}: ${Strings.iso(d.paper!['location'] as String)}'),
              ]),
            if (d.trail != null)
              _Section(t('trail'), [for (final e in d.trail!) Text('${t('kind.${(e as Map<String, dynamic>)['kind']}')} · ${t('stageN')} ${e['step']}')]),
            if (actions['approve'] == true) Padding(padding: const EdgeInsets.only(top: 16), child: FilledButton(onPressed: () => _approve(doc), child: Text(t('approve')))),
          ]);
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
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [SizedBox(width: 110, child: Text(label, style: TextStyle(color: Theme.of(context).hintColor))), Expanded(child: Text(value))]),
      );
}

class _Section extends StatelessWidget {
  const _Section(this.title, this.children);
  final String title;
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.only(top: 16),
        child: Padding(padding: const EdgeInsets.all(16), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text(title, style: Theme.of(context).textTheme.titleMedium), const SizedBox(height: 8), ...children])),
      );
}
