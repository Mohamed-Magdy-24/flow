part of '../onboarding_screen.dart';

IconData _stepIcon(String id) => switch (id) {
  'documents' => LucideIcons.fileText,
  'approvals' => LucideIcons.squareCheck,
  'account' => LucideIcons.userCog,
  'notifications' => LucideIcons.bellRing,
  'locations' => LucideIcons.mapPin,
  'people' => LucideIcons.users,
  'types' => LucideIcons.fileCog,
  'integrations' => LucideIcons.plug,
  'guide' => LucideIcons.bookOpen,
  _ => LucideIcons.sparkles,
};

/// The floating chips around the document. Labels are localized through the
/// same string table as every other onboarding sentence; the trio rotates
/// with the step so the hero answers the screen it sits on.
const _chips = <(String, IconData)>[
  ('onboarding.chip.documents', LucideIcons.fileText),
  ('onboarding.chip.approvals', LucideIcons.squareCheck),
  ('onboarding.chip.signatures', LucideIcons.penLine),
  ('onboarding.chip.tracking', LucideIcons.eye),
];
