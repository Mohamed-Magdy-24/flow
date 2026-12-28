import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';

/// The shell at one moment: who is signed in, the counters, and the list
/// the user is looking at with its search and filters.
class ShellState {
  const ShellState({
    this.view = ShellView.home,
    this.account = const ShellAccountDto.empty(),
    this.hasAccount = false,
    this.types = const [],
    this.counts = const ShellCounts(),
    this.items = const ResourceLoading(),
    this.query = '',
    this.status = '',
    this.type = '',
    this.sort = '',
    this.filters = const DocumentFilterParams.empty(),
    this.savedFilters = const [],
    this.directory = const [],
  });

  final ShellView view;

  /// The signed-in account, parsed once; empty until it is read.
  final ShellAccountDto account;

  /// Whether the account has been read at all.
  final bool hasAccount;
  final List<ShellDocumentTypeDto> types;
  final ShellCounts counts;
  final ResourceState<List<ShellListItemDto>> items;
  final String query;

  /// The filters the web's list offers beside the search: a status, a
  /// document type and a sort.
  final String status;
  final String type;
  final String sort;

  /// The rest of the filter vocabulary, from the filter sheet or an
  /// applied saved filter.
  final DocumentFilterParams filters;
  final List<ShellSavedFilterDto> savedFilters;
  final List<ShellPersonDto> directory;

  bool get approver => account.approver;
  List<ShellSiteDto> get sites => account.sites;
  List<String> get roles => account.catalogRoles;

  bool get filtered =>
      query.isNotEmpty ||
      status.isNotEmpty ||
      type.isNotEmpty ||
      sort.isNotEmpty ||
      filters.hasSetValues;

  String filterValue(String key) => filters.valueOf(key);

  bool get hasExtraFilters => filters.hasSetValues;

  /// The whole current filter set, in the shape a saved filter stores.
  DocumentFilterParams get currentParams => DocumentFilterParams({
    if (query.isNotEmpty) 'q': query,
    if (status.isNotEmpty) 'status': status,
    if (type.isNotEmpty) 'type': type,
    if (sort.isNotEmpty) 'sort': sort,
  }).mergedWith(filters);

  /// Only the known extra keys, only when set: the set the list request
  /// and a saved filter both carry.
  static DocumentFilterParams extraFilters(DocumentFilterParams filters) =>
      filters.onlyKnown(shellExtraFilterKeys);

  ShellState copy({
    ShellView? view,
    ShellAccountDto? account,
    bool? hasAccount,
    List<ShellDocumentTypeDto>? types,
    ShellCounts? counts,
    ResourceState<List<ShellListItemDto>>? items,
    String? query,
    String? status,
    String? type,
    String? sort,
    DocumentFilterParams? filters,
    List<ShellSavedFilterDto>? savedFilters,
    List<ShellPersonDto>? directory,
  }) => ShellState(
    view: view ?? this.view,
    account: account ?? this.account,
    hasAccount: hasAccount ?? this.hasAccount,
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
