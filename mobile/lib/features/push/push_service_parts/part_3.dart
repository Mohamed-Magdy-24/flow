part of '../push_service.dart';

extension _PushServiceRegistration on PushService {
  Future<void> _register(String? token) async {
    if (token == null) {
      // Configured on paper but no token came back (Play services missing,
      // network): not the person's fault, and retryable.
      _set(PushPhase.failed, optedIn: true);
      return;
    }
    try {
      if (!await _serverConfigured()) {
        await _store.setToken(token);
        _set(PushPhase.serverNotConfigured, optedIn: true);
        return;
      }
      await _api.put(ApiPaths.pushSubscriptions, {
        'channel': 'fcm',
        'platform': 'android',
        'locale': _locale,
        'token': token,
      });
      await _store.setToken(token);
      _set(PushPhase.enabled, optedIn: true);
    } on ApiException catch (e, st) {
      FlowErrorLog.swallowed('push:register', e, st);
      _set(
        e.status == 404 || e.status == 501 || e.status == 503
            ? PushPhase.serverNotConfigured
            : PushPhase.failed,
        optedIn: true,
      );
    } catch (e, st) {
      FlowErrorLog.swallowed('push:register', e, st);
      _set(PushPhase.failed, optedIn: true);
    }
  }

  /// Removes this device's token from the signed-in account.
  ///
  /// Returns true only when the server confirmed the removal (2xx) or
  /// reported it already gone (404); only then is the local token cleared.
  /// Any other API or transport failure keeps — and re-persists — the
  /// token, so the caller can show the device as still opted in and a
  /// later retry unregisters exactly the token the server still holds.
  Future<bool> _unregister() async {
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
  PushPhase _stillOptedInPhase(PushPhase phase) => switch (phase) {
    PushPhase.serverNotConfigured || PushPhase.permissionDenied => phase,
    _ => PushPhase.enabled,
  };
}
