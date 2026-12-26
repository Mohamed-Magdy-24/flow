part of '../push_service.dart';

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
