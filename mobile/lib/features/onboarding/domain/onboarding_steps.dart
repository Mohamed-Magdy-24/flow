import 'package:flow_mobile/core/domain/capability.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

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

/// The tour for this account: welcome screens for everyone, then the setup
/// tutorial step by step, with only the setup steps this account can
/// actually perform. A standard user is never walked through creating
/// locations; a system admin is.
List<OnboardingStep> onboardingStepsFor(MeAccount me) => [
  const OnboardingStep('welcome'),
  const OnboardingStep('documents'),
  const OnboardingStep('approvals'),
  const OnboardingStep('account', target: 'account'),
  const OnboardingStep('notifications', target: 'notifications'),
  if (me.grantedAny(const [Capability.manageSites]))
    const OnboardingStep('locations', target: 'locations'),
  if (me.grantedAny(const [
    Capability.manageUserRoles,
    Capability.manageAccess,
    Capability.usersSuspend,
  ]))
    const OnboardingStep('people', target: 'people'),
  if (me.grantedAny(const [Capability.manageDocuments]))
    const OnboardingStep('types', target: 'types'),
  if (me.grantedAny(const [
        Capability.adminIntegrations,
        Capability.integrationsOwnAccount,
      ]) ||
      me.integrationsUsable > 0)
    const OnboardingStep('integrations', target: 'integrations'),
  const OnboardingStep('guide', target: 'guide'),
];

/// True when the account has already finished (or skipped) the tour.
/// The server stamps `onboardingCompletedAt` on PATCH /me/onboarding;
/// a missing or empty stamp is a first sign-in.
bool onboardingDone(MeAccount me) => me.onboardingDone;
