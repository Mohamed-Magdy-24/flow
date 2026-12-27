import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// One custody-trail line, display-ready: the kind in words, its stage
/// when it has one (a hand-over has none), and who it names. A kind
/// the catalogue does not know reads as its code, never as the key.
class DocumentTrailDto {
  const DocumentTrailDto(this.lines);

  factory DocumentTrailDto.fromTrail(List<PayloadDto>? trail, Strings t) =>
      DocumentTrailDto([
        for (final entry in trail ?? const <PayloadDto>[]) _line(entry, t),
      ]);

  final List<String> lines;

  static String _line(PayloadDto entry, Strings t) {
    final kind = '${entry.value('kind')}';
    final label = t('kind.$kind');
    return [
      label == 'kind.$kind' ? kind : label,
      if (entry.hasValue('step')) '${t('stageN')} ${entry.value('step')}',
      if (entry.hasValue('actor')) Strings.iso('${entry.value('actor')}'),
    ].join(' · ');
  }
}
