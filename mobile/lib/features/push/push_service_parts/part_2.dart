part of '../push_service.dart';

class PushService {
  PushService(this._api, {PushNativeBridge? bridge, PushLocalStore? store})
    : _bridge = bridge ?? MethodChannelPushBridge(),
      _store = store ?? const SecurePushLocalStore() {
    _bridge.onToken(_tokenRefreshed);
    _bridge.onTap((payload) => pendingTarget.value = parsePushTarget(payload));
  }

  final ApiClient _api;
  final PushNativeBridge _bridge;
  final PushLocalStore _store;

  final ValueNotifier<PushState> state = ValueNotifier(const PushState());

  /// A tapped notification waiting for the shell to navigate. Set from a tap
  /// while running, or from [loadInitialTarget] after a cold start; the
  /// shell consumes it (sets it back to null) once it has navigated.
  final ValueNotifier<PushTarget?> pendingTarget = ValueNotifier(null);

  bool _signedIn = false;
  String _locale = 'en';

  void _set(PushPhase phase, {bool? optedIn, bool? busy}) => state.value = state
      .value
      .copy(phase: phase, optedIn: optedIn, busy: busy);

  /// Reads the cold-start tap, if any. Called by the shell once signed in,
  /// so a tap that opened the app before sign-in still lands after it.
  Future<void> loadInitialTarget() async {
    final payload = await _bridge.takeInitialPayload();
    if (payload != null) pendingTarget.value = parsePushTarget(payload);
  }

  /// Refreshes the explained status for the settings screen. Registers
  /// nothing: turning push on is the person's explicit tap.
  Future<void> refresh() async {
    final optedIn = await _store.optedIn();
    final native = await _bridge.status();
    if (!native.configured) {
      _set(PushPhase.notConfigured, optedIn: optedIn);
      return;
    }
    if (!optedIn) {
      _set(PushPhase.disabled, optedIn: false);
      return;
    }
    if (!native.permissionGranted) {
      _set(PushPhase.permissionDenied, optedIn: true);
      return;
    }
    // Opted in and permitted: enabled as far as this device knows. The
    // server side is confirmed when registering (sign-in / enable).
    if (state.value.phase != PushPhase.serverNotConfigured) {
      _set(PushPhase.enabled, optedIn: true);
    } else {
      _set(PushPhase.serverNotConfigured, optedIn: true);
    }
  }

  /// The explicit enable in Notification preferences: permission first, then
  /// register this device's token for the signed-in account.
  Future<void> enable(String locale) async {
    _locale = locale;
    _set(state.value.phase, busy: true);
    try {
      final native = await _bridge.status();
      if (!native.configured) {
        _set(PushPhase.notConfigured, busy: false);
        return;
      }
      if (!native.permissionGranted && !await _bridge.requestPermission()) {
        // Keep the choice recorded so the screen can say what is missing;
        // granting permission later and tapping again completes it.
        await _store.setOptedIn(true);
        _set(PushPhase.permissionDenied, optedIn: true, busy: false);
        return;
      }
      await _store.setOptedIn(true);
      _signedIn = true;
      await _register(await _bridge.token());
    } finally {
      if (state.value.busy) _set(state.value.phase, busy: false);
    }
  }

  /// Turns push off for this device and unregisters its token.
  Future<void> disable() async {
    _set(state.value.phase, busy: true);
    try {
      await _store.setOptedIn(false);
      await _unregister();
      _set(PushPhase.disabled, optedIn: false, busy: false);
    } finally {
      if (state.value.busy) _set(state.value.phase, busy: false);
    }
  }

  /// After sign-in (and after a language change while signed in): when this
  /// device opted in earlier, bind its current token to this account.
  /// Never prompts for permission and never blocks sign-in.
  Future<void> syncAfterLogin(String locale) async {
    _locale = locale;
    _signedIn = true;
    try {
      if (!await _store.optedIn()) {
        await refresh();
        return;
      }
      final native = await _bridge.status();
      if (!native.configured) {
        _set(PushPhase.notConfigured, optedIn: true);
        return;
      }
      if (!native.permissionGranted) {
        _set(PushPhase.permissionDenied, optedIn: true);
        return;
      }
      await _register(await _bridge.token());
    } catch (e, st) {
      FlowErrorLog.swallowed('push:syncAfterLogin', e, st);
    }
  }

  /// Before sign-out, while the session can still call the server: remove
  /// this device's token from the account. The device choice stays, so the
  /// next sign-in re-registers. Best effort — sign-out always proceeds.
  Future<void> unregisterForLogout() async {
    _signedIn = false;
    try {
      await _unregister();
    } catch (e, st) {
      FlowErrorLog.swallowed('push:unregisterForLogout', e, st);
    }
  }

  /// Asks the server to send a test push to this account's devices.
  /// Throws on refusal so the screen can show the server's reason.
  Future<void> sendTest() =>
      _api.post(ApiPaths.pushTest, const <String, dynamic>{});

  void _tokenRefreshed(String token) {
    unawaited(() async {
      try {
        if (!await _store.optedIn()) return;
        await _store.setToken(token);
        // Signed out, the token is only remembered; the next sign-in binds
        // it to that account. Signed in, re-register at once.
        if (_signedIn) await _register(token);
      } catch (e, st) {
        FlowErrorLog.swallowed('push:tokenRefresh', e, st);
      }
    }());
  }

  /// GET /push/config, read tolerantly: the exact shape is the backend's,
  /// so any explicit "not configured" signal is honoured and anything else
  /// lets registration itself be the judge. A missing route (404) means an
  /// older server without push.
  Future<bool> _serverConfigured() async {
    try {
      final config = await _api.getMap(ApiPaths.pushConfig);
      for (final key in const [
        'enabled',
        'configured',
        'fcmEnabled',
        'fcmConfigured',
      ]) {
        if (config[key] == false) return false;
      }
      final channels = config['channels'];
      if (channels is List && !channels.contains('fcm')) return false;
      if (channels is Map && channels['fcm'] == false) return false;
      final fcm = config['fcm'];
      if (fcm is Map &&
          (fcm['enabled'] == false || fcm['configured'] == false)) {
        return false;
      }
      return true;
    } on ApiException catch (e) {
      if (e.status == 404 || e.status == 501) return false;
      rethrow;
    }
  }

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
      if (e.status != 404) FlowErrorLog.swallowed('push:unregister', e, st);
    }
    await _store.setToken(null);
  }
}
