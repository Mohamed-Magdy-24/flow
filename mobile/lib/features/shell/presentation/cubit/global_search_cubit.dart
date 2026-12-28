import 'dart:async';

import 'package:flutter_bloc/flutter_bloc.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/global_search_hit_dto.dart';

/// Global search at one moment: what was found, whether a search has
/// run at all (so "no results" is not shown before typing), whether
/// one is in flight, and whether the last one failed — a failure is
/// never printed as "no results".
class GlobalSearchState {
  const GlobalSearchState({
    this.hits = const [],
    this.searched = false,
    this.loading = false,
    this.failed = false,
  });

  final List<GlobalSearchHitDto> hits;
  final bool searched;
  final bool loading;
  final bool failed;
}

/// Global instant search (#28): one box over number, summary, amount,
/// person and attachment, debounced 300ms. The server scopes results
/// to papers this account may open, so nothing here can name a paper
/// it would refuse. A stale answer never overwrites a newer query.
class GlobalSearchCubit extends Cubit<GlobalSearchState> {
  GlobalSearchCubit(this._repository, this._locale)
    : super(const GlobalSearchState());

  final ShellRepository _repository;
  final LocaleCubit _locale;
  Timer? _debounce;
  int _request = 0;
  String _lastQuery = '';

  void queryChanged(String value) {
    _debounce?.cancel();
    final query = value.trim();
    if (query.length < 2) {
      _request++;
      emit(const GlobalSearchState());
      return;
    }
    _debounce = Timer(const Duration(milliseconds: 300), () => _search(query));
  }

  /// Runs the last query again after a failure.
  Future<void> retry() =>
      _lastQuery.length < 2 ? Future<void>.value() : _search(_lastQuery);

  Future<void> _search(String query) async {
    _lastQuery = query;
    final request = ++_request;
    emit(
      GlobalSearchState(
        hits: state.hits,
        searched: state.searched,
        loading: true,
      ),
    );
    try {
      final hits = await _repository.globalSearch(
        query,
        ar: _locale.state.isAr,
      );
      if (isClosed || request != _request) return;
      emit(GlobalSearchState(hits: hits, searched: true));
    } catch (_) {
      if (isClosed || request != _request) return;
      emit(const GlobalSearchState(searched: true, failed: true));
    }
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}
