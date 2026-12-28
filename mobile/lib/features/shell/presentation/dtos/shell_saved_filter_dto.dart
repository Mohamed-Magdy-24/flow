import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';

/// Who a saved filter can be shared with; carries its translation keys
/// and the field name the API expects for the target.
enum ShellShareSubjectKind {
  user('documents.shareWithPerson', 'userId'),
  role('documents.shareWithRole', 'role'),
  site('documents.shareWithFactory', 'siteId');

  const ShellShareSubjectKind(this.labelKey, this.bodyKey);
  final String labelKey;
  final String bodyKey;
}

/// Sharing a saved filter with one subject, as the API takes it.
class ShellFilterShareRequestDto {
  const ShellFilterShareRequestDto({required this.kind, required this.target});

  final ShellShareSubjectKind kind;
  final String target;

  Map<String, String> toJson() => {
    'subjectKind': kind.name,
    kind.bodyKey: target,
  };

  @override
  bool operator ==(Object other) =>
      other is ShellFilterShareRequestDto &&
      other.kind == kind &&
      other.target == target;

  @override
  int get hashCode => Object.hash(kind, target);
}

/// One existing share of a saved filter.
class ShellFilterShareDto {
  const ShellFilterShareDto({required this.id, required this.label});

  factory ShellFilterShareDto.fromPayload(
    PayloadDto share,
  ) => ShellFilterShareDto(
    id: '${share.value('id')}',
    label:
        '${share.value('subjectUserName') ?? share.value('subjectRole') ?? share.value('subjectSiteCode') ?? ''}',
  );

  final String id;
  final String label;
}

/// One saved filter, own or shared with the reader. A shared filter can
/// be applied; only its owner can rename, edit, share or delete it, and
/// the server enforces that whatever the sheet shows.
class ShellSavedFilterDto {
  const ShellSavedFilterDto({
    required this.params,
    required this.id,
    required this.name,
    required this.mine,
    required this.ownerName,
    required this.shares,
  });

  factory ShellSavedFilterDto.fromPayload(PayloadDto saved) =>
      ShellSavedFilterDto(
        params: ShellSavedFilterParamsDto.fromPayload(saved),
        id: '${saved.value('id')}',
        name: '${saved.value('name')}',
        mine: saved.boolean('mine'),
        ownerName: '${saved.value('ownerName')}',
        shares: [
          for (final share in saved.list('shares'))
            ShellFilterShareDto.fromPayload(share),
        ],
      );

  /// The stored parameters, as the cubit applies them.
  final ShellSavedFilterParamsDto params;
  final String id;
  final String name;
  final bool mine;
  final String ownerName;
  final List<ShellFilterShareDto> shares;

  String label(Strings t) => mine
      ? name
      : '$name · ${t('documents.sharedBy').replaceAll('{name}', ownerName)}';
}

/// The extra document filters beyond search, status, type and sort, keyed
/// as the API names them. The same vocabulary a saved filter stores.
const shellExtraFilterKeys = [
  'createdFrom',
  'createdTo',
  'amountMin',
  'amountMax',
  'currency',
  'creatorId',
  'handlerId',
  'siteId',
];

/// A saved filter's stored parameters, read as the list request they
/// restore: search, status, type, sort and the extra set.
class ShellSavedFilterParamsDto {
  const ShellSavedFilterParamsDto({
    required this.query,
    required this.status,
    required this.type,
    required this.sort,
    required this.filters,
  });

  factory ShellSavedFilterParamsDto.fromPayload(PayloadDto saved) {
    final params = saved.dto('params');
    String value(String key) => '${params.value(key) ?? ''}';
    return ShellSavedFilterParamsDto(
      query: value('q'),
      status: value('status'),
      type: value('type'),
      sort: value('sort'),
      filters: DocumentFilterParams({
        for (final key in shellExtraFilterKeys)
          if (value(key).isNotEmpty) key: value(key),
      }),
    );
  }

  final String query;
  final String status;
  final String type;
  final String sort;
  final DocumentFilterParams filters;
}
