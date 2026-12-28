import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/shell/data/repositories/shell_repository_impl.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_item_dto.dart';
import 'package:flutter_test/flutter_test.dart';

class _FakeApi extends ApiClient {
  _FakeApi(this.answer);

  final Map<String, Object?> answer;

  @override
  Future<PayloadDto> getDto(String path) async => PayloadDto(answer);
}

void main() {
  group('list items', () {
    test('a document row keeps its id and version for bulk approve', () {
      final item = ShellListItemDto.fromPayload(
        ShellView.approvals,
        PayloadDto({'id': 'd9', 'status': 'IN_REVIEW', 'version': 3}),
      );
      expect(item.id, 'd9');
      expect(item.version, 3);
      expect(item.document?.version, 3);
      expect(BulkApproveSelectionDto.fromItem(item).id, 'd9');
      final note = ShellListItemDto.fromPayload(
        ShellView.notifications,
        PayloadDto({'id': 'n9', 'event': 'approved'}),
      );
      expect(note.unread, isTrue);
      expect(note.document, isNull);
    });
  });
  group('counts and views', () {
    test('a missing or non-numeric count reads as zero', () async {
      Future<int> mine(Map<String, Object?> answer) async =>
          (await ShellRepositoryImpl(
            _FakeApi(answer),
          ).counts(approver: false, manageRequests: false)).mine;
      expect(await mine({'total': 7}), 7);
      expect(await mine({'total': '7'}), 0);
      expect(await mine({}), 0);
    });
    test('counts compare by value and views carry their title key', () {
      const counts = ShellCounts(unread: 1, pendingChanges: 2);
      expect(counts, const ShellCounts(unread: 1, pendingChanges: 2));
      expect(ShellView.notifications.labelKey, 'navNotifications');
      expect(ShellDocumentSort.waiting.labelKey, 'documents.sortWaiting');
    });
  });
}
