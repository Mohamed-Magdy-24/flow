import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_cubit.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';

class _Shell implements ShellRepository {
  Map<String, String> lastFilters = const {};
  String lastStatus = '';
  List<PayloadDto> saved = const [];
  Map<String, String>? createdParams;
  Map<String, String>? sharedBody;

  @override
  String? activeSite;
  @override
  Stream<void> realtimePings() => const Stream.empty();
  @override
  Future<List<PayloadDto>> documentTypes() async => const [];
  @override
  Future<ShellCounts> counts({
    required bool approver,
    required bool manageRequests,
    bool checkPendingChanges = false,
  }) async => const ShellCounts();
  @override
  Future<List<PayloadDto>> list(
    ShellView view, {
    String query = '',
    String status = '',
    String type = '',
    String sort = '',
    Map<String, String> filters = const {},
  }) async {
    lastFilters = filters;
    lastStatus = status;
    return const [];
  }

  @override
  Future<List<PayloadDto>> directory() async => const [
    PayloadDto({'id': 'u2', 'fullName': 'Omar Employee'}),
  ];
  @override
  Future<List<PayloadDto>> savedFilters() async => saved;
  @override
  Future<void> createSavedFilter(
    String name,
    Map<String, String> params,
  ) async => createdParams = params;
  @override
  Future<void> updateSavedFilter(
    String id, {
    String? name,
    Map<String, String>? params,
  }) async {}
  @override
  Future<void> shareSavedFilter(String id, Map<String, String> body) async =>
      sharedBody = body;
  @override
  Future<void> unshareSavedFilter(String id, String shareId) async {}
  @override
  Future<void> deleteSavedFilter(String id) async {}
  @override
  Future<void> markNotificationRead(String id) async {}
  @override
  Future<void> markAllNotificationsRead() async {}
  @override
  Future<void> logout() async {}
}

class _Profile implements ProfileRepository {
  @override
  Future<PayloadDto> me() async => PayloadDto({
    'fullName': 'Sara',
    'roles': ['standard_user'],
    'sites': <Object?>[],
  });
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  test('extra filters reach the list, and only the known keys', () async {
    final shell = _Shell();
    final cubit = ShellCubit(shell, _Profile());
    await cubit.open(ShellView.mine);
    await cubit.applyFilters({
      'amountMin': '1000',
      'handlerId': 'u2',
      'payee': 'Delta',
      'currency': '',
    });
    expect(shell.lastFilters, {'amountMin': '1000', 'handlerId': 'u2'});
    expect(cubit.state.currentParams, {'amountMin': '1000', 'handlerId': 'u2'});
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
    expect(shell.lastFilters, {
      'createdFrom': '2026-12-01',
      'amountMin': '5000',
    });
    await cubit.close();
  });

  test('saving and sharing go through the repository', () async {
    final shell = _Shell();
    final cubit = ShellCubit(shell, _Profile());
    await cubit.open(ShellView.mine);
    await cubit.applyFilters({'siteId': 's1'});
    await cubit.saveCurrentFilter('  One factory  ');
    expect(shell.createdParams, {'siteId': 's1'});
    await cubit.shareSavedFilter('f1', {'subjectKind': 'role', 'role': 'cfo'});
    expect(shell.sharedBody, {'subjectKind': 'role', 'role': 'cfo'});
    await cubit.close();
  });
}
