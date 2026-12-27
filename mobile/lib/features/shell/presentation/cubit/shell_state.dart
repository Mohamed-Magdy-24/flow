import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';

/// The shell at one moment: who is signed in, the counters, and the list
/// the user is looking at with its search and filters.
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
  final List<ShellDocumentTypeDto> types;
  final ShellCounts counts;
  final ResourceState<List<PayloadDto>> items;
  final String query;

  /// The filters the web's list offers beside the search: a status, a
  /// document type and a sort.
  final String status;
  final String type;
  final String sort;

  /// The rest of the filter vocabulary, from the filter sheet or an
  /// applied saved filter.
  final Map<String, String> filters;
  final List<ShellSavedFilterDto> savedFilters;
  final List<ShellPersonDto> directory;

  /// The signed-in account, parsed for the drawer and the gates.
  ShellAccountDto get account => ShellAccountDto.fromPayload(me);
  PayloadDto get effective => account.effective;
  bool get approver => account.approver;
  List<PayloadDto> get sites => me?.list('sites') ?? const [];
  List<String> get roles => account.catalogRoles;

  bool get filtered =>
      query.isNotEmpty ||
      status.isNotEmpty ||
      type.isNotEmpty ||
      sort.isNotEmpty ||
      filters.values.any((value) => value.isNotEmpty);

  String filterValue(String key) => filters[key] ?? '';

  bool get hasExtraFilters => filters.values.any((value) => value.isNotEmpty);

  /// The whole current filter set, in the shape a saved filter stores.
  Map<String, String> get currentParams => {
    if (query.isNotEmpty) 'q': query,
    if (status.isNotEmpty) 'status': status,
    if (type.isNotEmpty) 'type': type,
    if (sort.isNotEmpty) 'sort': sort,
    for (final entry in filters.entries)
      if (entry.value.isNotEmpty) entry.key: entry.value,
  };

  /// Only the known extra keys, only when set: the set the list request
  /// and a saved filter both carry.
  static Map<String, String> extraFilters(Map<String, String> filters) => {
    for (final entry in filters.entries)
      if (shellExtraFilterKeys.contains(entry.key) && entry.value.isNotEmpty)
        entry.key: entry.value,
  };

  ShellState copy({
    ShellView? view,
    PayloadDto? me,
    List<ShellDocumentTypeDto>? types,
    ShellCounts? counts,
    ResourceState<List<PayloadDto>>? items,
    String? query,
    String? status,
    String? type,
    String? sort,
    Map<String, String>? filters,
    List<ShellSavedFilterDto>? savedFilters,
    List<ShellPersonDto>? directory,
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
