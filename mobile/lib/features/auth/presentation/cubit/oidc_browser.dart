import 'package:flutter/services.dart';

import 'package:flow_mobile/core/config/app_config.dart';

/// Opens the identity provider's authorization URL in the system
/// browser (never an in-app web view, so the provider password never
/// touches Flow). The native side accepts https URLs only.
class OidcBrowser {
  const OidcBrowser([MethodChannel? channel])
    : _channel = channel ?? const MethodChannel('com.flow.flow_mobile/links');

  final MethodChannel _channel;

  Future<bool> open(String authorizationUrl) async {
    final uri = Uri.tryParse(authorizationUrl);
    final allowed =
        uri != null &&
        (uri.scheme == 'https' ||
            (AppConfig.emulatorBuild &&
                uri.scheme == 'http' &&
                AppConfig.emulatorHosts.contains(uri.host)));
    if (!allowed) return false;
    try {
      return await _channel.invokeMethod<bool>('openAuthUrl', {
            'url': authorizationUrl,
          }) ??
          false;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }
}
