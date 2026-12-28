import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_options.dart';
import 'package:flow_mobile/features/access_requests/domain/entities/access_request.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/access_requests_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/cubit/request_access_cubit.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_options_view_dto.dart';
import 'package:flow_mobile/features/access_requests/presentation/dtos/access_request_view_dto.dart';

enum AccessCardPhase { loading, failed, ready }

/// The account-screen card at one state: the pending request or the ask
/// button, the last five answered ones, and the options the form offers.
class MyRequestsViewDto {
  const MyRequestsViewDto({
    required this.phase,
    required this.failureMessage,
    required this.pending,
    required this.history,
    required this.options,
  });

  factory MyRequestsViewDto.fromState(
    ResourceState<MyRequests> state, {
    required Strings strings,
  }) {
    final data = state is ResourceLoaded<MyRequests> ? state.data : null;
    final labels = AccessOptionsViewDto(
      options: data?.options,
      strings: strings,
    );
    final rows = [
      for (final r in data?.items ?? const <AccessRequest>[])
        AccessRequestRowDto.fromRequest(
          r,
          labels: labels,
          canGrantRoles: false,
        ),
    ];
    return MyRequestsViewDto(
      phase: switch (state) {
        ResourceFailed<MyRequests>() => AccessCardPhase.failed,
        ResourceLoaded<MyRequests>() => AccessCardPhase.ready,
        ResourceLoading<MyRequests>() => AccessCardPhase.loading,
      },
      failureMessage: state is ResourceFailed<MyRequests>
          ? state.failure.sentence(strings)
          : null,
      pending: rows.where((r) => r.isPending).firstOrNull,
      history: rows.where((r) => !r.isPending).take(5).toList(),
      options: data?.options,
    );
  }

  final AccessCardPhase phase;
  final String? failureMessage;
  final AccessRequestRowDto? pending;
  final List<AccessRequestRowDto> history;
  final AccessOptions? options;
}

/// The approver inbox at one state: pending first, then the answered ones.
class ApprovalInboxViewDto {
  const ApprovalInboxViewDto({
    required this.phase,
    required this.failureMessage,
    required this.pending,
    required this.history,
    required this.options,
    required this.canGrantRoles,
  });

  factory ApprovalInboxViewDto.fromState(
    ResourceState<ApprovalInbox> state, {
    required Strings strings,
  }) {
    final data = state is ResourceLoaded<ApprovalInbox> ? state.data : null;
    final labels = AccessOptionsViewDto(
      options: data?.options,
      strings: strings,
    );
    final rows = [
      for (final r in data?.items ?? const <AccessRequest>[])
        AccessRequestRowDto.fromRequest(
          r,
          labels: labels,
          canGrantRoles: data?.canGrantRoles ?? false,
        ),
    ];
    return ApprovalInboxViewDto(
      phase: switch (state) {
        ResourceFailed<ApprovalInbox>() => AccessCardPhase.failed,
        ResourceLoaded<ApprovalInbox>() => AccessCardPhase.ready,
        ResourceLoading<ApprovalInbox>() => AccessCardPhase.loading,
      },
      failureMessage: state is ResourceFailed<ApprovalInbox>
          ? state.failure.sentence(strings)
          : null,
      pending: rows.where((r) => r.isPending).toList(),
      history: rows.where((r) => !r.isPending).toList(),
      options: data?.options,
      canGrantRoles: data?.canGrantRoles ?? false,
    );
  }

  final AccessCardPhase phase;
  final String? failureMessage;
  final List<AccessRequestRowDto> pending;
  final List<AccessRequestRowDto> history;
  final AccessOptions? options;
  final bool canGrantRoles;

  bool get isEmpty => pending.isEmpty && history.isEmpty;
}
