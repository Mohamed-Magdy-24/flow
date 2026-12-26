part of '../shell_cubit.dart';

/// The extra document filters beyond search, status, type and sort, keyed as the API
/// names them: createdFrom, createdTo, amountMin, amountMax, currency, creatorId,
/// handlerId, siteId. The same vocabulary a saved filter stores.
const extraFilterKeys = [
  'createdFrom',
  'createdTo',
  'amountMin',
  'amountMax',
  'currency',
  'creatorId',
  'handlerId',
  'siteId',
];

class ShellState {
  const ShellState({
    this.view = ShellView.home,
    this.me,
    this.types = const [],
    this.counts = const ShellCounts(),
    this.items = const ResourceLoading(),
    this.query = '',
    this.status = '',
    this.type = '',
    this.sort = '',
    this.filters = const {},
    this.savedFilters = const [],
    this.directory = const [],
  });
  final ShellView view;
  final PayloadDto? me;
  final List<PayloadDto> types;
  final ShellCounts counts;
  final ResourceState<List<PayloadDto>> items;
  final String query;

  /// The filters the web's list offers beside the search: a status, a document type and a sort.
  final String status;
  final String type;
  final String sort;

  /// The rest of the filter vocabulary, from the filter sheet or an applied saved filter.
  final Map<String, String> filters;
  final List<PayloadDto> savedFilters;
  final List<PayloadDto> directory;
  bool get filtered =>
      query.isNotEmpty ||
      status.isNotEmpty ||
      type.isNotEmpty ||
      sort.isNotEmpty ||
      filters.values.any((v) => v.isNotEmpty);

  /// The whole current filter set, in the shape a saved filter stores.
  Map<String, String> get currentParams => {
    if (query.isNotEmpty) 'q': query,
    if (status.isNotEmpty) 'status': status,
    if (type.isNotEmpty) 'type': type,
    if (sort.isNotEmpty) 'sort': sort,
    for (final e in filters.entries)
      if (e.value.isNotEmpty) e.key: e.value,
  };

  PayloadDto get effective => PayloadDto.fromDynamic(me?['effective']);
  bool get approver => ((me?['roles'] as List<dynamic>?) ?? const []).any(
    (r) => r != 'standard_user',
  );
  List<PayloadDto> get sites => ((me?['sites'] as List<dynamic>?) ?? const [])
      .map(PayloadDto.fromDynamic)
      .toList();
  List<String> get roles =>
      ((PayloadDto.fromDynamic(me?['catalog'])['roles'] as List<dynamic>?) ??
              const [])
          .map((r) => '$r')
          .toList();

  ShellState copy({
    ShellView? view,
    PayloadDto? me,
    List<PayloadDto>? types,
    ShellCounts? counts,
    ResourceState<List<PayloadDto>>? items,
    String? query,
    String? status,
    String? type,
    String? sort,
    Map<String, String>? filters,
    List<PayloadDto>? savedFilters,
    List<PayloadDto>? directory,
  }) => ShellState(
    view: view ?? this.view,
    me: me ?? this.me,
    types: types ?? this.types,
    counts: counts ?? this.counts,
    items: items ?? this.items,
    query: query ?? this.query,
    status: status ?? this.status,
    type: type ?? this.type,
    sort: sort ?? this.sort,
    filters: filters ?? this.filters,
    savedFilters: savedFilters ?? this.savedFilters,
    directory: directory ?? this.directory,
  );
}

/// The app shell: who is signed in, the counters, and the list the user is looking at.
