import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// One custody-trail entry, parsed once: its kind, its stage when it
/// has one (a hand-over has none), and who it names.
class DocumentTrailEntryDto {
  const DocumentTrailEntryDto({
    required this.kind,
    required this.step,
    required this.actor,
  });

  factory DocumentTrailEntryDto.fromPayload(PayloadDto entry) =>
      DocumentTrailEntryDto(
        kind: '${entry.value('kind')}',
        step: entry.hasValue('step') ? entry.value('step') : null,
        actor: entry.hasValue('actor') ? entry.value('actor') : null,
      );

  final String kind;
  final Object? step;
  final Object? actor;

  /// The line in the reader's language: the kind in words, its stage
  /// when it has one, and who it names. A kind the catalogue does not
  /// know reads as its code, never as the key.
  String line(Strings t) {
    final label = t('kind.$kind');
    return [
      label == 'kind.$kind' ? kind : label,
      if (step != null) '${t('stageN')} $step',
      if (actor != null) Strings.iso('$actor'),
    ].join(' · ');
  }
}

/// The custody trail, one entry per hand-over and decision.
class DocumentTrailDto {
  const DocumentTrailDto(this.entries);

  final List<DocumentTrailEntryDto> entries;

  List<String> lines(Strings t) => [for (final entry in entries) entry.line(t)];
}
