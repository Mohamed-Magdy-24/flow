part of '../push_service.dart';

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
