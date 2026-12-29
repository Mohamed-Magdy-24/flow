import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// One Navision archive source the reader may open, through their own
/// connection or one shared with them.
class NavisionSourceDto {
  const NavisionSourceDto({
    required this.integrationId,
    required this.sourceId,
    required this.name,
    required this.connectionNameAr,
    required this.connectionNameEn,
    required this.hasSite,
    required this.siteNameAr,
    required this.siteNameEn,
    required this.mine,
    required this.ownerName,
  });

  factory NavisionSourceDto.fromPayload(PayloadDto source) => NavisionSourceDto(
    integrationId: '${source.value('integrationId')}',
    sourceId: '${source.value('sourceId')}',
    name: source.value('name'),
    connectionNameAr: source.value('connectionNameAr'),
    connectionNameEn: source.value('connectionNameEn'),
    hasSite: source.hasValue('siteId'),
    siteNameAr: source.value('siteNameAr'),
    siteNameEn: source.value('siteNameEn'),
    mine: source.boolean('mine'),
    ownerName: source.value('ownerName'),
  );

  final String integrationId;
  final String sourceId;
  final Object? name;
  final Object? connectionNameAr;
  final Object? connectionNameEn;
  final bool hasSite;
  final Object? siteNameAr;
  final Object? siteNameEn;
  final bool mine;
  final Object? ownerName;

  String label(Strings t) {
    final connection = t.isAr ? connectionNameAr : connectionNameEn;
    final site = hasSite
        ? ' · ${t.isAr ? siteNameAr ?? siteNameEn ?? '' : siteNameEn ?? siteNameAr ?? ''}'
        : '';
    final owner = mine ? t('archive.navMine') : '${ownerName ?? ''}';
    final ownerPart = owner.isEmpty ? '' : ' ($owner)';
    return '$connection · $name$site$ownerPart';
  }
}

/// One paper read live from Navision.
class NavisionPaperDto {
  const NavisionPaperDto({
    required this.title,
    required this.type,
    required this.metaLine,
  });

  factory NavisionPaperDto.fromPayload(PayloadDto paper) => NavisionPaperDto(
    title: '${paper.value('title')}',
    type: '${paper.value('type')}',
    metaLine: '${paper.value('key')} · ${paper.value('date') ?? ''}',
  );

  final String title;
  final String type;
  final String metaLine;
}

/// The Navision archive answer: its papers, and whether NAV cut the list.
class NavisionPapersDto {
  const NavisionPapersDto({required this.papers, required this.truncated});

  factory NavisionPapersDto.fromPayload(PayloadDto result) => NavisionPapersDto(
    papers: [
      for (final paper in result.list('items'))
        NavisionPaperDto.fromPayload(paper),
    ],
    truncated: result.boolean('truncated'),
  );

  final List<NavisionPaperDto> papers;
  final bool truncated;
}

/// One published Navision record set this person may open.
class NavisionModuleDto {
  const NavisionModuleDto({
    required this.integrationId,
    required this.sourceId,
    required this.label,
  });

  factory NavisionModuleDto.fromPayload(PayloadDto module) => NavisionModuleDto(
    integrationId: '${module.value('integrationId')}',
    sourceId: '${module.value('sourceId')}',
    label: '${module.value('name')} · ${module.value('entitySet')}',
  );

  final String integrationId;
  final String sourceId;
  final String label;
}
