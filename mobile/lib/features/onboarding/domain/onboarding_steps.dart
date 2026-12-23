import 'package:flow_mobile/core/utils/json.dart';

/// One screen of the first-time tour. [target] names the configure screen the
/// step can open mid-tour (null for the welcome screens themselves); the view
/// maps it to a widget, so this stays pure and testable.
class OnboardingStep {
  const OnboardingStep(this.id, {this.target});
  final String id;
  final String? target;

  String get titleKey => 'onboarding.$id.title';
  String get bodyKey => 'onboarding.$id.body';
}

/// Whether [me] holds any of [capabilities] in its effective map.
bool hasAnyCapability(JsonMap me, List<String> capabilities) {
  final effective = me['effective'];
  if (effective is! Map) return false;
  return capabilities.any((c) => effective[c] == true);
}

/// The tour for this account: welcome screens for everyone, then the setup
/// tutorial step by step, with only the setup steps this account can
/// actually perform. A standard user is never walked through creating
/// locations; a system admin is.
List<OnboardingStep> onboardingStepsFor(JsonMap me) => [
      const OnboardingStep('welcome'),
      const OnboardingStep('documents'),
      const OnboardingStep('approvals'),
      const OnboardingStep('account', target: 'account'),
      const OnboardingStep('notifications', target: 'notifications'),
      if (hasAnyCapability(me, const ['manageSites']))
        const OnboardingStep('locations', target: 'locations'),
      if (hasAnyCapability(
          me, const ['manageUserRoles', 'manageAccess', 'users.suspend']))
        const OnboardingStep('people', target: 'people'),
      if (hasAnyCapability(me, const ['manageDocuments']))
        const OnboardingStep('types', target: 'types'),
      if (hasAnyCapability(
          me, const ['admin.integrations', 'integrations.ownAccount']))
        const OnboardingStep('integrations', target: 'integrations'),
      const OnboardingStep('guide', target: 'guide'),
    ];

/// True when the account has already finished (or skipped) the tour.
/// The server stamps `onboardingCompletedAt` on PATCH /me/onboarding;
/// a missing or empty stamp is a first sign-in.
bool onboardingDone(JsonMap me) {
  final at = me['onboardingCompletedAt'];
  return at is String && at.isNotEmpty;
}
