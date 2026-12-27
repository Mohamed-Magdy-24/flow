/// Capability-gated actions. Every widget here is only built when the
/// account holds the capability (`/me` effective map); the server enforces
/// each one again.
library;

export 'ask_fields_dialog.dart';
export 'confirm_dialog.dart';
export 'flow_actions.dart';
