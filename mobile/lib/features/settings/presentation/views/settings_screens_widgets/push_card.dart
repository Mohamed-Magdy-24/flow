part of '../settings_screens.dart';

/// Outside-app phone notifications (Android FCM): the explicit opt-in for
/// this device, its honest status, and a test send. The switch registers
/// or unregisters this phone's token for the signed-in account; when
/// Firebase or the server is not set up yet, the status says which.
class _PushCard extends StatefulWidget {
  const _PushCard();

  @override
  State<_PushCard> createState() => _PushCardState();
}
