import 'dart:convert';

import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/utils/format.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/core/widgets/failure_text.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';

/// The connections and what crossed them, read on a phone.
///
/// The web's integrations screen links a person's own external account to a factory they reach
/// and can add its source and pull mapping; this one does
/// not pretend to. It shows the state of each connection and the log of every call - what was sent
/// and what came back - and offers the one action that is honest from a phone: replay a call that
/// failed. Anything the web cannot do yet is missing here too, and the screen says so instead of
/// looking finished.
class IntegrationsScreen extends StatefulWidget {
  const IntegrationsScreen({super.key});

  @override
  State<IntegrationsScreen> createState() => _IntegrationsScreenState();
}

class _IntegrationsScreenState extends State<IntegrationsScreen> {
  List<JsonMap>? _items;
  List<JsonMap>? _calls;
  String _direction = '';
  String _state = '';
  Object? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    final repo = context.read<AdminRepository>();
    try {
      final items = await repo.integrations();
      final calls = await repo.integrationCalls(direction: _direction, state: _state);
      if (mounted) setState(() { _items = items; _calls = calls; _error = null; });
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _replay(JsonMap call) async {
    final notice = context.read<NoticeCubit>();
    try {
      await context.read<AdminRepository>().replayIntegrationCall('${call['id']}');
      notice.show('integrations.replayed');
    } catch (e) {
      notice.fail(e);
    }
    await _load();
  }

  /// The web's own words for a call's state and the tone it gives it; a code the catalogue does not
  /// know is shown as it is rather than under a made-up label.
  String _stateLabel(Strings t, Object? state) {
    final code = '$state';
    final key = 'integrations.stateKind.$code';
    final label = t(key);
    return label == key ? code : label;
  }

  Tone _stateTone(Object? state) =>
      state == 'delivered' ? Tone.success : state == 'dead' ? Tone.danger : Tone.warning;

  /// The web translates the event code too, and falls back to the code when it has no wording.
  String _eventLabel(Strings t, JsonMap call) {
    final event = '${call['event'] ?? ''}';
    if (event.isEmpty) return '${call['endpointUrl'] ?? '-'}';
    final key = 'integrations.eventKind.$event';
    final label = t(key);
    return label == key ? event : label;
  }

  String _json(Object? value) {
    try {
      return const JsonEncoder.withIndent('  ').convert(value);
    } catch (_) {
      return '$value';
    }
  }

  void _openCall(Strings t, JsonMap call) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Palette.surface,
      isScrollControlled: true,
      builder: (ctx) => SafeArea(
        child: ConstrainedBox(
          // Never taller than the screen: the sheet scrolls on a short
          // landscape phone instead of overflowing.
          constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(ctx).height * 0.9),
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(Tk.s4),
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(_eventLabel(t, call), style: flowText(Tk.tMd, w: FontWeight.w600)),
            const SizedBox(height: Tk.s2),
            Text('${call['endpointUrl'] ?? ''}', style: flowText(Tk.tXs, color: Palette.muted), textDirection: TextDirection.ltr),
            const SizedBox(height: Tk.s3),
            Text('${t('integrations.sent')}:', style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted)),
            ConstrainedBox(
              constraints: BoxConstraints(maxHeight: (MediaQuery.sizeOf(context).height * 0.3).clamp(96.0, 320.0)),
              child: SingleChildScrollView(
                child: SelectableText(_json(call['request']), style: flowText(12, height: 1.45), textDirection: TextDirection.ltr),
              ),
            ),
            const SizedBox(height: Tk.s3),
            Text('${t('integrations.received')}:', style: flowText(Tk.tXs, w: FontWeight.w600, color: Palette.muted)),
            Text(
              call['error'] != null ? '${call['error']}' : '${t('common.status')}: ${call['responseStatus'] ?? '-'}',
              style: flowText(Tk.tSm, height: 1.5),
              textDirection: call['error'] != null ? null : TextDirection.ltr,
            ),
            if (call['mine'] == true && call['direction'] == 'outbound' && (call['state'] == 'dead' || call['state'] == 'failed'))
              Padding(
                padding: const EdgeInsets.only(top: Tk.s4),
                child: FilledButton(onPressed: () { Navigator.of(ctx).pop(); _replay(call); }, child: Text(t('integrations.replay'))),
              ),
            ]),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = context.watch<LocaleCubit>().state;
    return Scaffold(
      appBar: FlowTopBar(
        leading: RoundIconButton(icon: t.isAr ? LucideIcons.arrowRight : LucideIcons.arrowLeft, tooltip: t('back'), onPressed: () => Navigator.of(context).maybePop()),
        actions: [LangPill(label: t('language'), onPressed: context.read<LocaleCubit>().toggle)],
      ),
      body: _error != null
          ? ListView(padding: const EdgeInsets.all(Tk.s4), children: [FlowCard(child: Text(failureText(t, _error!), style: flowText(Tk.tSm, color: Palette.muted)))])
          : _items == null
              ? ListView(padding: const EdgeInsets.all(Tk.s4), children: const [FlowCard(child: Center(child: FlowLoading(size: 64)))])
              : ListView(padding: const EdgeInsets.fromLTRB(Tk.s4, Tk.s5, Tk.s4, Tk.s8), children: [
                  PageIn(child: Text(t('navIntegrations'), style: flowText(Tk.tDisplay, w: FontWeight.w600, height: 1.15, letter: -0.68))),
                  const SizedBox(height: Tk.s2),
                  PageIn(child: Text(t('integrations.phoneNote'), style: flowText(Tk.tSm, color: Palette.muted, height: 1.5))),
                  const SizedBox(height: Tk.s4),
                  if (_items!.isEmpty) PageIn(child: FlowCard(child: Text(t('integrations.empty'), style: flowText(Tk.tSm, color: Palette.muted)))),
                  for (final c in _items!)
                    PageIn(
                      child: Padding(
                        padding: const EdgeInsets.only(bottom: Tk.s3),
                        child: FlowCard(
                          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                            Row(children: [
                              Expanded(child: Text('${c['code']} · ${t.isAr ? c['nameAr'] ?? c['nameEn'] : c['nameEn'] ?? c['nameAr']}', style: flowText(Tk.tMd, w: FontWeight.w600))),
                              FlowBadge(c['enabled'] == true ? t('common.active') : t('common.inactive'), tone: c['enabled'] == true ? Tone.success : Tone.neutral),
                            ]),
                            if (c['siteId'] != null) ...[
                              const SizedBox(height: Tk.s2),
                              Text('${t('integrations.factory')}: ${t.isAr ? c['siteNameAr'] ?? c['siteNameEn'] ?? '' : c['siteNameEn'] ?? c['siteNameAr'] ?? ''}', style: flowText(Tk.tXs, color: Palette.muted)),
                            ],
                            if (c['endpoints'] is List && (c['endpoints'] as List).isNotEmpty) ...[
                              const SizedBox(height: Tk.s2),
                              for (final e in (c['endpoints'] as List).whereType<Map>())
                                Padding(
                                  padding: const EdgeInsets.only(top: 2),
                                  child: Text('${e['url'] ?? ''}', style: flowText(Tk.tXs, color: Palette.muted), textDirection: TextDirection.ltr, maxLines: 2, overflow: TextOverflow.ellipsis),
                                ),
                            ],
                          ]),
                        ),
                      ),
                    ),
                  const SizedBox(height: Tk.s2),
                  PageIn(child: Text(t('integrations.log'), style: flowText(Tk.tLg, w: FontWeight.w600))),
                  const SizedBox(height: Tk.s2),
                  PageIn(
                    child: Row(children: [
                      Expanded(child: FlowPicker(
                        label: t('integrations.direction'),
                        placeholder: t('common.all'),
                        value: _direction.isEmpty ? null : _direction,
                        options: () => {'': t('common.all'), 'outbound': t('integrations.outbound'), 'inbound': t('integrations.inbound')},
                        onChanged: (v) { setState(() => _direction = v); _load(); },
                      )),
                      const SizedBox(width: Tk.s3),
                      Expanded(child: FlowPicker(
                        label: t('common.status'),
                        placeholder: t('common.all'),
                        value: _state.isEmpty ? null : _state,
                        options: () => {
                          '': t('common.all'),
                          'pending': t('integrations.stateKind.pending'),
                          'delivered': t('integrations.stateKind.delivered'),
                          'failed': t('integrations.stateKind.failed'),
                          'dead': t('integrations.stateKind.dead'),
                        },
                        onChanged: (v) { setState(() => _state = v); _load(); },
                      )),
                    ]),
                  ),
                  const SizedBox(height: Tk.s4),
                  if ((_calls ?? const []).isEmpty) PageIn(child: FlowCard(child: Text(t('integrations.noCalls'), style: flowText(Tk.tSm, color: Palette.muted)))),
                  for (final call in _calls ?? const <JsonMap>[])
                    PageIn(
                      child: Padding(
                        padding: const EdgeInsets.only(bottom: Tk.s2),
                        child: FlowCard(
                          padding: const EdgeInsets.all(Tk.s4),
                          onTap: () => _openCall(t, call),
                          child: Row(children: [
                            Icon(call['direction'] == 'inbound' ? LucideIcons.download : LucideIcons.upload, size: 16, color: Palette.muted),
                            const SizedBox(width: Tk.s3),
                            Expanded(
                              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                Text(_eventLabel(t, call), style: flowText(Tk.tSm, w: FontWeight.w500), maxLines: 1, overflow: TextOverflow.ellipsis),
                                Text(
                                  '${formatTimestamp('${call['createdAt']}', isAr: t.isAr)} · ${call['responseStatus'] ?? '-'} · ${call['latencyMs'] ?? '-'} ms',
                                  style: flowText(Tk.tXs, color: Palette.muted),
                                  textDirection: TextDirection.ltr,
                                ),
                              ]),
                            ),
                            FlowBadge(_stateLabel(t, call['state']), tone: _stateTone(call['state'])),
                          ]),
                        ),
                      ),
                    ),
                ]),
    );
  }
}
