part of '../integrations_screen.dart';

extension _IntegrationsScreenStateParts1 on _IntegrationsScreenState {
  Future<void> _load() async {
    final repo = context.read<AdminRepository>();
    try {
      final items = await repo.integrations();
      final calls = await repo.integrationCalls(
        direction: _direction,
        state: _state,
      );
      if (_isMounted) {
        _updateState(() {
          _items = items;
          _calls = calls;
          _error = null;
        });
      }
    } catch (e) {
      if (_isMounted) _updateState(() => _error = e);
    }
  }

  Future<void> _replay(PayloadDto call) async {
    final notice = context.read<NoticeCubit>();
    try {
      await context.read<AdminRepository>().replayIntegrationCall(
        '${call.value('id')}',
      );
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

  Tone _stateTone(Object? state) => state == 'delivered'
      ? Tone.success
      : state == 'dead'
      ? Tone.danger
      : Tone.warning;

  /// The web translates the event code too, and falls back to the code when it has no wording.
  String _eventLabel(Strings t, PayloadDto call) {
    final event = '${call.value('event') ?? ''}';
    if (event.isEmpty) return '${call.value('endpointUrl') ?? '-'}';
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
}
