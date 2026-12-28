import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/global_search_hit_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';

class _Shell implements ShellRepository {
  DocumentFilterParams lastFilters = const DocumentFilterParams.empty();
  String lastStatus = '';
  List<ShellSavedFilterDto> saved = const [];
  DocumentFilterParams? createdParams;
  ShellFilterShareRequestDto? sharedBody;

  @override
  String? activeSite;
  @override
  Stream<void> realtimePings() => const Stream.empty();
  @override
  Future<List<ShellDocumentTypeDto>> documentTypes() async => const [];
  @override
  Future<ShellCounts> counts({
    required bool approver,
    required bool manageRequests,
    bool checkPendingChanges = false,
  }) async => const ShellCounts();
  @override
  Future<List<ShellListItemDto>> list(
    ShellView view, {
    String query = '',
    String status = '',
    String type = '',
    String sort = '',
    DocumentFilterParams filters = const DocumentFilterParams.empty(),
  }) async {
    lastFilters = filters;
    lastStatus = status;
    return const [];
  }

  @override
  Future<List<GlobalSearchHitDto>> globalSearch(
    String query, {
    required bool ar,
  }) async => const [];
  @override
  Future<List<ShellPersonDto>> directory() async => const [
    ShellPersonDto(id: 'u2', fullName: 'Omar Employee'),
  ];
  @override
  Future<List<ShellSavedFilterDto>> savedFilters() async => saved;
  @override
  Future<void> createSavedFilter(
    String name,
    DocumentFilterParams params,
  ) async => createdParams = params;
  @override
  Future<void> updateSavedFilter(
    String id, {
    String? name,
    DocumentFilterParams? params,
  }) async {}
  @override
  Future<void> shareSavedFilter(
    String id,
    ShellFilterShareRequestDto share,
  ) async => sharedBody = share;
  @override
  Future<void> unshareSavedFilter(String id, String shareId) async {}
  @override
  Future<void> deleteSavedFilter(String id) async {}
  @override
  Future<void> markNotificationRead(String id) async {}
  @override
  Future<void> markAllNotificationsRead() async {}
  @override
  Future<void> actOnNotification(
    String id, {
    required String action,
    required int version,
    String? comment,
  }) async {}
  @override
  Future<BulkApproveResultDto> bulkApprove(
    List<BulkApproveSelectionDto> selected,
  ) async => BulkApproveResultDto(approved: selected.length);
  @override
  Future<void> logout() async {}
}

class _Profile implements ProfileRepository {
  @override
  Future<MeAccount> me() async => MeAccount.fromPayload(
    PayloadDto({
      'fullName': 'Sara',
      'roles': ['standard_user'],
      'sites': <Object?>[],
    }),
  );
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('extra filters reach the list, and only the known keys', () async {
    final shell = _Shell();
    final cubit = ShellCubit(shell, _Profile());
    await cubit.open(ShellView.mine);
    await cubit.applyFilters(
      const DocumentFilterParams({
        'amountMin': '1000',
        'handlerId': 'u2',
        'payee': 'Delta',
        'currency': '',
      }),
    );
    expect(
      shell.lastFilters,
      const DocumentFilterParams({'amountMin': '1000', 'handlerId': 'u2'}),
    );
    expect(
      cubit.state.currentParams,
      const DocumentFilterParams({'amountMin': '1000', 'handlerId': 'u2'}),
    );
    await cubit.close();
  });

  test('applying a saved filter sets the whole filter set', () async {
    final shell = _Shell();
    final cubit = ShellCubit(shell, _Profile());
    await cubit.open(ShellView.all);
    await cubit.applySavedFilter(
      ShellSavedFilterDto.fromPayload(
        PayloadDto({
          'id': 'f1',
          'name': 'Big papers',
          'mine': false,
          'params': {
            'status': 'IN_REVIEW',
            'amountMin': '5000',
            'createdFrom': '2026-12-01',
          },
        }),
      ),
    );
    expect(shell.lastStatus, 'IN_REVIEW');
    expect(
      shell.lastFilters,
      const DocumentFilterParams({
        'createdFrom': '2026-12-01',
        'amountMin': '5000',
      }),
    );
    await cubit.close();
  });

  test('saving and sharing go through the repository', () async {
    final shell = _Shell();
    final cubit = ShellCubit(shell, _Profile());
    await cubit.open(ShellView.mine);
    await cubit.applyFilters(const DocumentFilterParams({'siteId': 's1'}));
    await cubit.saveCurrentFilter('  One factory  ');
    expect(shell.createdParams, const DocumentFilterParams({'siteId': 's1'}));
    await cubit.shareSavedFilter(
      'f1',
      const ShellFilterShareRequestDto(
        kind: ShellShareSubjectKind.role,
        target: 'cfo',
      ),
    );
    expect(
      shell.sharedBody,
      const ShellFilterShareRequestDto(
        kind: ShellShareSubjectKind.role,
        target: 'cfo',
      ),
    );
    expect(shell.sharedBody!.toJson(), {'subjectKind': 'role', 'role': 'cfo'});
    await cubit.close();
  });
}
