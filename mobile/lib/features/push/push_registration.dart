import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/push/push_state.dart';

/// Registering and unregistering this device's token with the server, and
/// remembering exactly which token was registered so sign-out and disable
/// can remove it even after a restart.
class PushTokenRegistration {
  PushTokenRegistration(
    this._api, {
    required this._bridge,
    required this._store,
    required this._onPhase,
  });

  final ApiClient _api;
  final PushNativeBridge _bridge;
  final PushLocalStore _store;
  final void Function(PushPhase phase, {bool? optedIn, bool? busy}) _onPhase;

  Future<void> register(String? token, {required String locale}) async {
    if (token == null) {
      // Configured on paper but no token came back (Play services missing,
      // network): not the person's fault, and retryable.
      _onPhase(PushPhase.failed, optedIn: true);
      return;
    }
    try {
      if (!await _serverConfigured()) {
        await _store.setToken(token);
        _onPhase(PushPhase.serverNotConfigured, optedIn: true);
        return;
      }
      await _api.put(ApiPaths.pushSubscriptions, {
        'channel': 'fcm',
        'platform': 'android',
        'locale': locale,
        'token': token,
      });
      await _store.setToken(token);
      _onPhase(PushPhase.enabled, optedIn: true);
    } on ApiException catch (e, st) {
      FlowErrorLog.swallowed('push:register', e, st);
      _onPhase(
        e.status == 404 || e.status == 501 || e.status == 503
            ? PushPhase.serverNotConfigured
            : PushPhase.failed,
        optedIn: true,
      );
    } catch (e, st) {
      FlowErrorLog.swallowed('push:register', e, st);
      _onPhase(PushPhase.failed, optedIn: true);
    }
  }

  /// Removes this device's token from the signed-in account.
  ///
  /// Returns true only when the server confirmed the removal (2xx) or
  /// reported it already gone (404); only then is the local token cleared.
  /// Any other API or transport failure keeps — and re-persists — the
  /// token, so the caller can show the device as still opted in and a
  /// later retry unregisters exactly the token the server still holds.
  Future<bool> unregister() async {
    final token = await _store.token() ?? await _bridge.token();
    if (token == null) return true;
    try {
      await _api.delete(
        ApiPaths.pushSubscriptions,
        body: {'channel': 'fcm', 'token': token},
      );
    } on ApiException catch (e, st) {
      // Already gone (404): nothing left to remove on the server.
      if (e.status != 404) {
        FlowErrorLog.swallowed('push:unregister', e, st);
        await _retainToken(token);
        return false;
      }
    } catch (e, st) {
      FlowErrorLog.swallowed('push:unregister', e, st);
      await _retainToken(token);
      return false;
    }
    await _store.setToken(null);
    return true;
  }

  /// Keeps [token] as the stored token after a failed unregister. The
  /// token may have come from the native bridge rather than the store, so
  /// retaining means writing it back, not merely not clearing it.
  Future<void> _retainToken(String token) async {
    try {
      await _store.setToken(token);
    } catch (e, st) {
      FlowErrorLog.swallowed('push:unregister:retainToken', e, st);
    }
  }

  /// The phase a failed disable returns to: the on-phase it started from,
  /// or enabled when it started from a phase the settings switch renders
  /// as off — the server still holds the token either way.
  static PushPhase stillOptedInPhase(PushPhase phase) => switch (phase) {
    PushPhase.serverNotConfigured || PushPhase.permissionDenied => phase,
    _ => PushPhase.enabled,
  };

  /// GET /push/config, read tolerantly: the exact shape is the backend's,
  /// so any explicit "not configured" signal is honoured and anything else
  /// lets registration itself be the judge. A missing route (404) means an
  /// older server without push.
  Future<bool> _serverConfigured() async {
    try {
      final config = await _api.getDto(ApiPaths.pushConfig);
      for (final key in const [
        'enabled',
        'configured',
        'fcmEnabled',
        'fcmConfigured',
      ]) {
        if (config.value(key) == false) return false;
      }
      final channels = config.value('channels');
      if (channels is List && !channels.contains('fcm')) return false;
      if (channels is Map && config.dto('channels').value('fcm') == false) {
        return false;
      }
      final fcm = config.dto('fcm');
      if (fcm.value('enabled') == false || fcm.value('configured') == false) {
        return false;
      }
      return true;
    } on ApiException catch (e) {
      if (e.status == 404 || e.status == 501) return false;
      rethrow;
    }
  }
}
