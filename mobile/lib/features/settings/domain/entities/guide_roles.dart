import 'package:flow_mobile/core/domain/payload_dto.dart';

/// Role guides the server still holds pending for this account, and
/// those already seen. Parsed once at the repository boundary; cubits
/// and the drawer badge read these lists, never the payload.
final class GuideRoles {
  const GuideRoles({required this.pending, required this.seen});

  factory GuideRoles.fromPayload(PayloadDto payload) => GuideRoles(
    pending: payload.strings('pendingGuideRoles'),
    seen: payload.strings('guideSeenRoles'),
  );

  final List<String> pending;
  final List<String> seen;
}
