import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/push/push_service.dart';

/// Every event the system can emit, same list as the web page, each with
/// the translation key its row prints.
enum NotificationEvent {
  awaitingAction('awaiting_action'),
  approved('approved'),
  atPurchasing('at_purchasing'),
  returned('returned'),
  returnToRelay('return_to_relay'),
  paid('paid'),
  purchased('purchased'),
  cancelled('cancelled'),
  chatMessage('chat_message'),
  chatMention('chat_mention'),
  dmMessage('dm_message'),
  delegationStarted('delegation_started'),
  accessGranted('access_granted'),
  accessRequestSubmitted('access_request_submitted'),
  accessRequestApproved('access_request_approved'),
  accessRequestRejected('access_request_rejected'),
  stepReminder('step_reminder'),
  stepEscalated('step_escalated'),
  draftCreatedForYou('draft_created_for_you'),
  documentForwarded('document_forwarded'),
  documentReassigned('document_reassigned'),
  breakGlass('break_glass'),
  announcement('announcement'),
  delegationRequested('delegation_requested'),
  paperTransferred('paper_transferred'),
  documentCreated('document_created'),
  cycleCreated('cycle_created'),
  resubmitDueSoon('resubmit_due_soon'),
  resubmitOverdue('resubmit_overdue'),
  paperSpawned('paper_spawned'),
  automationNotify('automation_notify'),
  automationRunFailed('automation_run_failed'),
  followedPaperUpdate('followed_paper_update'),
  recurringPaperCreated('recurring_paper_created'),
  privilegeChangeSubmitted('privilege_change_submitted'),
  privilegeChangeApproved('privilege_change_approved'),
  privilegeChangeRejected('privilege_change_rejected'),
  privilegeChangeCancelled('privilege_change_cancelled'),
  privilegeChangeConflict('privilege_change_conflict');

  const NotificationEvent(this.wire);

  final String wire;

  String get labelKey => 'notifprefs.event.$wire';
}

/// One event row as printed: its name, whether it lands, and the word
/// for that state.
class NotificationEventRowDto {
  const NotificationEventRowDto({
    required this.event,
    required this.label,
    required this.enabled,
    required this.stateLabel,
  });

  final NotificationEvent event;
  final String label;
  final bool enabled;
  final String stateLabel;
}

/// The notification preferences as printed, from the muted set.
class NotificationPrefsDto {
  const NotificationPrefsDto({required this.rows});

  factory NotificationPrefsDto.fromMuted(
    Set<String> muted, {
    required Strings strings,
  }) => NotificationPrefsDto(
    rows: [
      for (final event in NotificationEvent.values)
        NotificationEventRowDto(
          event: event,
          label: strings(event.labelKey),
          enabled: !muted.contains(event.wire),
          stateLabel: muted.contains(event.wire)
              ? strings('notifprefs.off')
              : strings('notifprefs.on'),
        ),
    ],
  );

  final List<NotificationEventRowDto> rows;
}

/// This device's push opt-in as the card prints it: the switch position,
/// the honest status line, and whether a test send is offered.
class PushCardDto {
  const PushCardDto({
    required this.on,
    required this.statusLabel,
    required this.showTest,
    required this.busy,
  });

  factory PushCardDto.fromState(PushState state, {required Strings strings}) =>
      PushCardDto(
        on:
            state.phase == PushPhase.enabled ||
            state.phase == PushPhase.serverNotConfigured ||
            state.phase == PushPhase.permissionDenied,
        statusLabel: strings('push.status.${state.phase.name}'),
        showTest: state.phase == PushPhase.enabled,
        busy: state.busy,
      );

  final bool on;
  final String statusLabel;
  final bool showTest;
  final bool busy;
}

/// Quiet hours and snooze as stored. Minutes the server did not send
/// stay null; the card's own defaults decide what it prints and saves,
/// exactly as it did reading the payload.
class QuietHoursDto {
  const QuietHoursDto({
    required this.enabled,
    required this.startMinute,
    required this.endMinute,
    required this.snoozedUntil,
  });

  factory QuietHoursDto.fromPayload(SettingsPayload payload) => QuietHoursDto(
    enabled: payload.boolean('enabled'),
    startMinute: payload.integer('startMinute'),
    endMinute: payload.integer('endMinute'),
    snoozedUntil: payload.string('snoozedUntil'),
  );

  final bool enabled;
  final int? startMinute;
  final int? endMinute;
  final String? snoozedUntil;

  bool snoozedAt(DateTime now) {
    final until = snoozedUntil;
    return until != null && (DateTime.tryParse(until)?.isAfter(now) ?? false);
  }

  String timeLabel(int minute) =>
      '${(minute ~/ 60).toString().padLeft(2, '0')}:'
      '${(minute % 60).toString().padLeft(2, '0')}';
}
