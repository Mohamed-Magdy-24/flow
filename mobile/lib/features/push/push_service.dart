import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flow_mobile/features/push/push_route.dart';

/// Outside-app push on Android, through native Firebase Cloud Messaging.
///
/// There is deliberately no FlutterFire/pub dependency: the Android side
/// (MainActivity + FlowFirebaseMessagingService) talks to this service over
/// one MethodChannel. The app must keep working before Firebase is set up,
/// so every native and server failure lands in a [PushPhase] the settings
/// screen can explain — never in a crash or a blocked sign-in:
///
/// * No `google-services.json` in the build → [PushPhase.notConfigured].
/// * Backend without FCM credentials → [PushPhase.serverNotConfigured].
/// * Permission refused → [PushPhase.permissionDenied].
///
/// Push is opt-in per device: nothing is registered until the person turns
/// it on in Notification preferences. After that, each sign-in re-registers
/// the current token for the signed-in account, signing out unregisters it,
/// and a token refresh re-registers while signed in.
enum PushPhase {
  /// Not checked yet.
  unknown,

  /// The person has not turned push on for this device.
  disabled,

  /// Registered with the server for the signed-in account.
  enabled,

  /// This build carries no Firebase configuration (no google-services.json).
  notConfigured,

  /// The server answered that FCM is not set up on its side.
  serverNotConfigured,

  /// Android notification permission is not granted.
  permissionDenied,

  /// Something else failed; the person can retry.
  failed,
}

class PushState {
  const PushState({
    this.phase = PushPhase.unknown,
    this.optedIn = false,
    this.busy = false,
  });

  final PushPhase phase;

  /// The device-level choice, kept across sign-outs so the next sign-in
  /// re-registers without asking again.
  final bool optedIn;
  final bool busy;

  PushState copy({PushPhase? phase, bool? optedIn, bool? busy}) => PushState(
    phase: phase ?? this.phase,
    optedIn: optedIn ?? this.optedIn,
    busy: busy ?? this.busy,
  );
}

/// What the native side reports about itself.
class PushNativeStatus {
  const PushNativeStatus({
    required this.configured,
    required this.permissionGranted,
  });

  /// Firebase initialised, i.e. the build carries google-services.json.
  final bool configured;
  final bool permissionGranted;
}

/// The native half of push. An interface so the service tests against a fake
/// and the MethodChannel stays in one place.
abstract interface class PushNativeBridge {
  Future<PushNativeStatus> status();

  /// Asks for POST_NOTIFICATIONS (Android 13+). True when granted.
  Future<bool> requestPermission();

  /// The current FCM registration token, or null when Firebase is not
  /// configured or the token cannot be fetched.
  Future<String?> token();

  /// The payload of the notification tap that cold-started the app, once.
  Future<Object?> takeInitialPayload();

  /// Token refreshes from FirebaseMessagingService.onNewToken.
  void onToken(void Function(String token) handler);

  /// Notification taps while the app process is alive.
  void onTap(void Function(Object? payload) handler);
}

class MethodChannelPushBridge implements PushNativeBridge {
  MethodChannelPushBridge([MethodChannel? channel])
    : _channel = channel ?? const MethodChannel('com.flow.flow_mobile/push');

  final MethodChannel _channel;
  void Function(String token)? _tokenHandler;
  void Function(Object? payload)? _tapHandler;
  bool _listening = false;

  void _listen() {
    if (_listening) return;
    _listening = true;
    _channel.setMethodCallHandler((call) async {
      switch (call.method) {
        case 'onToken':
          final token = call.arguments;
          if (token is String && token.isNotEmpty) _tokenHandler?.call(token);
        case 'onNotificationTap':
          _tapHandler?.call(call.arguments);
      }
      return null;
    });
  }

  @override
  Future<PushNativeStatus> status() async {
    try {
      final raw = await _channel.invokeMapMethod<String, dynamic>('getStatus');
      return PushNativeStatus(
        configured: raw?['configured'] == true,
        permissionGranted: raw?['permissionGranted'] == true,
      );
    } on MissingPluginException {
      // No Android host (tests, another platform): push is simply absent.
      return const PushNativeStatus(
        configured: false,
        permissionGranted: false,
      );
    } on PlatformException {
      return const PushNativeStatus(
        configured: false,
        permissionGranted: false,
      );
    }
  }

  @override
  Future<bool> requestPermission() async {
    try {
      return await _channel.invokeMethod<bool>('requestPermission') ?? false;
    } on MissingPluginException {
      return false;
    } on PlatformException {
      return false;
    }
  }

  @override
  Future<String?> token() async {
    try {
      final token = await _channel.invokeMethod<String>('getToken');
      return token == null || token.isEmpty ? null : token;
    } on MissingPluginException {
      return null;
    } on PlatformException {
      return null;
    }
  }

  @override
  Future<Object?> takeInitialPayload() async {
    try {
      return await _channel.invokeMethod<Object?>('takeInitialPayload');
    } on MissingPluginException {
      return null;
    } on PlatformException {
      return null;
    }
  }

  @override
  void onToken(void Function(String token) handler) {
    _tokenHandler = handler;
    _listen();
  }

  @override
  void onTap(void Function(Object? payload) handler) {
    _tapHandler = handler;
    _listen();
  }
}

/// The device choice and the last token this device registered, kept in the
/// platform keystore like the session tokens. The token is stored so sign-out
/// and disable can unregister exactly what was registered, even after a
/// restart or a refresh the app did not see.
abstract interface class PushLocalStore {
  Future<bool> optedIn();
  Future<void> setOptedIn(bool value);
  Future<String?> token();
  Future<void> setToken(String? value);
}

class SecurePushLocalStore implements PushLocalStore {
  const SecurePushLocalStore();
  static const _storage = FlutterSecureStorage();
  static const _optedInKey = 'push_opted_in';
  static const _tokenKey = 'push_fcm_token';

  @override
  Future<bool> optedIn() async {
    try {
      return await _storage.read(key: _optedInKey) == '1';
    } catch (_) {
      return false;
    }
  }

  @override
  Future<void> setOptedIn(bool value) =>
      _storage.write(key: _optedInKey, value: value ? '1' : '0');

  @override
  Future<String?> token() async {
    try {
      return await _storage.read(key: _tokenKey);
    } catch (_) {
      return null;
    }
  }

  @override
  Future<void> setToken(String? value) => value == null
      ? _storage.delete(key: _tokenKey)
      : _storage.write(key: _tokenKey, value: value);
}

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
