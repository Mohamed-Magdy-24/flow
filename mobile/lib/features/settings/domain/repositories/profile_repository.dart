import 'package:flow_mobile/features/settings/domain/entities/guide_roles.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/account_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/notification_prefs_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/signature_dto.dart';

/// The signed-in person: profile, photo, signed-in devices and notification preferences.
abstract interface class ProfileRepository {
  Future<MeAccount> me();

  /// Stamps `onboardingCompletedAt` on the account (PATCH /me/onboarding):
  /// the welcome tour was finished or skipped and must not be offered again.
  Future<void> completeOnboarding();

  /// Role guides still pending for this account (`pendingGuideRoles`) and
  /// those already seen (`guideSeenRoles`). A newly granted role or
  /// capability lands here server-side, with an `access_granted`
  /// notification whose payload kind is `role_guide`.
  Future<GuideRoles> guideState();

  /// Marks role guides as seen once their tutorial is done.
  Future<void> ackGuides(List<String> roleCodes);
  Future<List<int>> avatar(String userId);
  Future<void> uploadAvatar(String filename, List<int> bytes);
  Future<void> removeAvatar();
  Future<void> updateProfile({
    required String fullName,
    String? jobTitle,
    String? phone,
  });
  Future<List<AccountSessionDto>> sessions();

  /// Ends one device, or every other device when [id] is null.
  Future<void> endSession(String? id);
  Future<void> changePassword({required String current, required String next});

  Future<Set<String>> mutedEvents();
  Future<void> setEventMuted(String event, bool muted);

  /// Quiet hours + snooze (#23): push and live pings held, rows still listed.
  Future<QuietHoursDto> quietHours();
  Future<QuietHoursDto> setQuietHours({
    required bool enabled,
    required int startMinute,
    required int endMinute,
    required String timeZone,
  });
  Future<QuietHoursDto> setSnooze(DateTime? until);

  /// One session only (#45): signing in elsewhere ends this device.
  Future<bool> singleSession();
  Future<void> setSingleSession(bool enabled);

  /// The account's signatures, the active one flagged. Each row carries its
  /// `id` and whether it is the one approvals use. On a server that still
  /// holds a single signature this is that one row, with no `id`, or empty.
  Future<List<SignatureItemDto>> mySignatures();

  /// One signature's picture, or null when it is gone. A null [id] reads the
  /// active signature, which is the only one a single-signature server has.
  Future<List<int>?> signatureImage(String? id);

  /// Adds a signature from its extracted PNG as base64, optionally named
  /// and made the active one. On a single-signature server this replaces
  /// the signature on file.
  Future<void> addSignature(
    String mime,
    String data, {
    String? label,
    bool activate = false,
  });

  /// Renames one signature, replaces its picture, or both (PATCH).
  Future<void> updateSignature(String id, {String? label, String? data});

  /// Makes one signature the active one: the one every approval carries.
  Future<void> activateSignature(String id);

  /// Removes one signature. A null [id] removes the single signature a
  /// single-signature server holds.
  Future<void> deleteSignature(String? id);
}
