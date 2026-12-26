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

  Future<void> _unregister() async {
    final token = await _store.token() ?? await _bridge.token();
    if (token == null) return;
    try {
      await _api.delete(
        ApiPaths.pushSubscriptions,
        body: {'channel': 'fcm', 'token': token},
      );
    } on ApiException catch (e, st) {
      // Already gone (404) or an older server: nothing left to remove.
      if (e.status != 404) {
        FlowErrorLog.swallowed('push:unregister', e, st);
      }
    }
    await _store.setToken(null);
  }
}
