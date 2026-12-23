import 'dart:typed_data';

import 'package:file_picker/file_picker.dart' as fp;
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';
import 'package:flow_mobile/features/portal/presentation/cubit/portal_cubit.dart';

/// The Portal: sign in with a Tax Portal user, read that company's papers,
/// and control a paper — accept, reject or cancel — from inside Flow through
/// that same sign-in. The password is sealed on the server; opening a paper
/// downloads its PDF through Flow, audit-logged. Until the first live
/// sign-in the screen says it is built against a stand-in portal.
class PortalScreen extends StatelessWidget {
  const PortalScreen({super.key});

  @override
  Widget build(BuildContext context) => BlocProvider(
        create: (context) => PortalCubit(context.read<PortalRepository>(), context.read<NoticeCubit>()),
        child: const _PortalView(),
      );
}

class _PortalView extends StatefulWidget {
  const _PortalView();
  @override
  State<_PortalView> createState() => _PortalViewState();
}

class _PortalViewState extends State<_PortalView> {
  final _username = TextEditingController();
  final _password = TextEditingController();
  final _q = TextEditingController();
  final _type = TextEditingController();
  String _environment = 'production';
  String? _connectionId;
  String? _from;
  String? _to;
  List<JsonMap> _papers = const [];
  bool _papersLoaded = false;

  Future<void> _loadPapers() async {
    final id = _connectionId;
    if (id == null) return;
    final result = await context.read<PortalCubit>().papers(
          id,
          query: _q.text.trim().isEmpty ? null : _q.text.trim(),
          type: _type.text.trim().isEmpty ? null : _type.text.trim(),
          from: _from,
          to: _to,
        );
    if (!mounted || result == null) return;
    setState(() {
      _papers = result.list('items');
      _papersLoaded = true;
    });
  }

  Future<void> _pickDate(bool isFrom) async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked == null || !mounted) return;
    final iso = '${picked.year.toString().padLeft(4, '0')}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
    setState(() => isFrom ? _from = iso : _to = iso);
    await _loadPapers();
  }

  Future<void> _openPdf(JsonMap paper) async {
    final id = _connectionId;
    if (id == null) return;
    final bytes = await context.read<PortalCubit>().paperPdf(id, '${paper['uuid']}');
    if (bytes == null) return;
    try {
      await fp.FilePicker.saveFile(fileName: 'eta-${paper['uuid']}.pdf', bytes: Uint8List.fromList(bytes));
    } catch (_) {
      // No save dialog on this platform; the bytes were still fetched.
    }
  }

  Future<void> _act(JsonMap paper, String action) async {
    final id = _connectionId;
    if (id == null) return;
    final t = context.read<LocaleCubit>().state;
    String? reason;
    if (action != 'accept') {
      final controller = TextEditingController();
      reason = await showDialog<String>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(t(action == 'reject' ? 'portal.reject' : 'portal.cancelPaper')),
          content: FlowField(label: t('portal.reason'), controller: controller, hint: t('portal.reasonHint'), rtlAware: true),
          actions: [
            TextButton(onPressed: () => Navigator.of(dialogContext).pop(), child: Text(t('cancel'))),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(controller.text.trim()),
              child: Text(t(action == 'reject' ? 'portal.reject' : 'portal.cancelPaper')),
            ),
          ],
        ),
      );
      if (reason == null || reason.isEmpty || !mounted) return;
    }
    final ok = await context.read<PortalCubit>().act(id, '${paper['uuid']}', action: action, reason: reason);
    if (ok && mounted) await _loadPapers();
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).pop())),
      body: BlocBuilder<PortalCubit, ResourceState<JsonMap>>(
        builder: (context, state) {
          final connections = state is ResourceLoaded<JsonMap> ? state.data.list('items') : const <JsonMap>[];
          if (_connectionId == null && connections.isNotEmpty) {
            _connectionId = '${connections.first['id']}';
            WidgetsBinding.instance.addPostFrameCallback((_) => _loadPapers());
          }
          return ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
            Text(t('portal.title'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68)),
            const SizedBox(height: Tk.s2),
            Text(t('portal.subtitle'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s2),
            Text(t('portal.liveNote'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5)),
            const SizedBox(height: Tk.s4),
            FlowCard(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(t('portal.connectTitle'), style: flowText(Tk.tMd, w: FontWeight.w600)),
                const SizedBox(height: Tk.s3),
                FlowField(label: t('portal.username'), controller: _username, rtlAware: true),
                FlowField(label: t('portal.password'), controller: _password, obscure: true, hint: t('portal.passwordHint')),
                DropdownButton<String>(
                  isExpanded: true,
                  value: _environment,
                  items: [
                    DropdownMenuItem(value: 'production', child: Text(t('portal.production'))),
                    DropdownMenuItem(value: 'preproduction', child: Text(t('portal.preproduction'))),
                  ],
                  onChanged: (v) => setState(() => _environment = v ?? 'production'),
                ),
                const SizedBox(height: Tk.s3),
                FilledButton(
                  onPressed: () async {
                    final ok = await context.read<PortalCubit>().connect(
                          username: _username.text.trim(),
                          password: _password.text,
                          environment: _environment,
                        );
                    if (ok && mounted) {
                      _password.clear();
                      _connectionId = null;
                      _papersLoaded = false;
                    }
                  },
                  child: Text(t('portal.connect')),
                ),
              ]),
            ),
            const SizedBox(height: Tk.s4),
            if (state is ResourceLoading<JsonMap>)
              const FlowCard(child: Center(child: FlowLoading(size: 64)))
            else if (state is ResourceFailed<JsonMap>)
              FlowCard(child: Text(state.failure.sentence(t), style: flowText(Tk.tSm, color: Palette.muted)))
            else if (connections.isEmpty)
              FlowEmpty(t('portal.noConnections'))
            else ...[
              DropdownButton<String>(
                isExpanded: true,
                value: _connectionId,
                hint: Text(t('portal.selectConnection')),
                items: [
                  for (final c in connections)
                    DropdownMenuItem(
                      value: '${c['id']}',
                      child: Text('${c['companyName'] ?? c['username']} · ${c['taxRegistrationNo'] ?? ''}'),
                    ),
                ],
                onChanged: (v) {
                  setState(() => _connectionId = v);
                  _loadPapers();
                },
              ),
              FlowField(label: t('portal.search'), controller: _q, rtlAware: true, onSubmitted: (_) => _loadPapers()),
              FlowField(label: t('portal.type'), controller: _type, rtlAware: true, onSubmitted: (_) => _loadPapers()),
              Wrap(spacing: Tk.s2, children: [
                OutlinedButton(onPressed: () => _pickDate(true), child: Text('${t('portal.from')}${_from == null ? '' : ' $_from'}')),
                OutlinedButton(onPressed: () => _pickDate(false), child: Text('${t('portal.to')}${_to == null ? '' : ' $_to'}')),
                OutlinedButton(
                  onPressed: () async {
                    final id = _connectionId;
                    if (id == null) return;
                    await context.read<PortalCubit>().disconnect(id);
                    if (mounted) {
                      setState(() {
                        _connectionId = null;
                        _papers = const [];
                        _papersLoaded = false;
                      });
                    }
                  },
                  child: Text(t('portal.disconnect')),
                ),
              ]),
              const SizedBox(height: Tk.s4),
              if (_papersLoaded && _papers.isEmpty)
                FlowEmpty(t('portal.empty'))
              else
                for (final paper in _papers)
                  Padding(
                    padding: const EdgeInsets.only(bottom: Tk.s3),
                    child: FlowCard(
                      onTap: () => _openPdf(paper),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Row(children: [
                          Expanded(child: Text('${paper['internalId'] ?? paper['uuid']}', maxLines: 1, overflow: TextOverflow.ellipsis, style: flowText(Tk.tMd, w: FontWeight.w600))),
                          FlowBadge('${paper['type'] ?? ''}', tone: Tone.neutral),
                        ]),
                        const SizedBox(height: Tk.s1),
                        Text(
                          '${paper['issueDate'] ?? ''} · ${paper['receiverName'] ?? ''} · ${paper['status'] ?? ''}',
                          style: flowText(Tk.tXs, color: Palette.subtle),
                        ),
                        const SizedBox(height: Tk.s1),
                        Text('${paper['totalAmount'] ?? ''} ${paper['currency'] ?? ''} · ${t('portal.download')}', style: flowText(Tk.tXs, color: Palette.muted)),
                        const SizedBox(height: Tk.s2),
                        Text(t('portal.controlHint'), style: flowText(Tk.tXs, color: Palette.subtle)),
                        const SizedBox(height: Tk.s2),
                        Wrap(spacing: Tk.s2, children: [
                          FilledButton(onPressed: () => _act(paper, 'accept'), child: Text(t('portal.accept'))),
                          OutlinedButton(onPressed: () => _act(paper, 'reject'), child: Text(t('portal.reject'))),
                          OutlinedButton(onPressed: () => _act(paper, 'cancel'), child: Text(t('portal.cancelPaper'))),
                        ]),
                      ]),
                    ),
                  ),
            ],
          ]);
        },
      ),
    );
  }
}
