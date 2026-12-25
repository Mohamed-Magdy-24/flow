part of '../onboarding_screen.dart';

/// The same tour, replayed from the Guide. No server stamp: it was already
/// answered, this is just the walkthrough again.
class OnboardingTourScreen extends StatefulWidget {
  const OnboardingTourScreen({super.key, required this.me});
  final JsonMap me;
  @override
  State<OnboardingTourScreen> createState() => _OnboardingTourScreenState();
}
