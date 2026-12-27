import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/shell/data/dtos/shell_count_dto.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/shell/presentation/cubit/shell_state.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_notification_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';
import 'package:flutter_test/flutter_test.dart';

const _strings = Strings('en');
void main() {
  group('account', () {
    test('capabilities grant only on a literal true', () {
      final account = ShellAccountDto.fromPayload(
        PayloadDto({
          'id': 'u1',
          'fullName': 'Sara',
          'roles': ['standard_user'],
          'effective': {
            'archive': true,
            'tracking': 'true',
            'manageAccess': 1,
            'visibility.pipeline': false,
          },
        }),
      );
      expect(account.capabilities.archive, isTrue);
      expect(account.capabilities.tracking, isFalse);
      expect(account.capabilities.manageAccess, isFalse);
      expect(account.capabilities.pipelineVisible, isFalse);
      // Opt-out flags stay on when the server says nothing.
      expect(account.capabilities.directMessagesVisible, isTrue);
      expect(account.capabilities.documentsCreateVisible, isTrue);
      expect(account.approver, isFalse);
    });
    test('approver, sites, catalog fallbacks and pending-changes gate', () {
      final account = ShellAccountDto.fromPayload(
        PayloadDto({
          'roles': ['cfo'],
          'sites': [
            {'id': 's1', 'code': 'BNF', 'nameEn': 'First', 'nameAr': 'الأول'},
            {'id': 's2', 'nameEn': 'Second'},
          ],
          'effective': {'configTransfer': true},
        }),
      );
      expect(account.approver, isTrue);
      expect(account.sites.first.shortLabel, 'BNF');
      expect(account.sites.last.shortLabel, 'Second');
      expect(account.sites.first.label(const Strings('ar')), 'الأول');
      expect(account.capabilities.canCheckPendingChanges, isTrue);
      expect(account.catalogRoles, isEmpty);
      expect(account.usersRoleCatalog, contains('cfo'));
      expect(account.usersRoleDetails, isNotEmpty);
      expect(account.roleLabels(_strings), _strings('roles.cfo'));
    });
    test('a missing account reads as empty, nothing invented', () {
      final account = ShellAccountDto.fromPayload(null);
      expect(account.id, isNull);
      expect(account.fullName, isEmpty);
      expect(account.sites, isEmpty);
      expect(account.approver, isFalse);
    });
  });
  group('document rows', () {
    test('a full row is display-ready', () {
      final doc = ShellDocumentDto.fromPayload(
        PayloadDto({
          'id': 'd1',
          'number': 'CDV-1',
          'summary': 'Invoice',
          'status': 'IN_REVIEW',
          'amount': 12500,
          'currency': 'EGP',
          'currentStep': 2,
          'workflowSteps': [
            <String, Object?>{},
            <String, Object?>{},
            <String, Object?>{},
          ],
        }),
        _strings,
      );
      expect(doc, isNotNull);
      expect(doc!.statusLabel, _strings('IN_REVIEW'));
      expect(doc.amountLabel, contains('12,500'));
      expect(doc.totalSteps, 3);
      expect(doc.showStageStrip, isTrue);
      expect(doc.stepLabel, contains('2/3'));
    });
    test('rows without an id or status are left out', () {
      expect(
        ShellDocumentDto.fromPayload(PayloadDto({'status': 'DRAFT'}), _strings),
        isNull,
      );
      expect(
        ShellDocumentDto.fromPayload(PayloadDto({'id': 'd1'}), _strings),
        isNull,
      );
      expect(
        ShellConversationDto.fromPayload(PayloadDto({'peer_name': 'Omar'})),
        isNull,
      );
    });
  });
  group('notifications', () {
    test('the sentence is filled from the catalogue', () {
      final note = ShellNotificationDto.fromPayload(
        PayloadDto({
          'id': 'n1',
          'event': 'approved',
          'documentId': 'd1',
          'payload': {'typeCode': 'CDV'},
        }),
        _strings,
      );
      expect(note.unread, isTrue);
      expect(note.documentId, 'd1');
      expect(note.text, contains(_strings('type.CDV')));
      expect(note.opensGuide, isFalse);
    });
    test('a role grant opens the guide; an unknown event says nothing', () {
      final grant = ShellNotificationDto.fromPayload(
        PayloadDto({
          'id': 'n2',
          'event': 'access_granted',
          'readAt': '2026-12-27',
          'payload': {'kind': 'role_guide'},
        }),
        _strings,
      );
      expect(grant.opensGuide, isTrue);
      expect(grant.unread, isFalse);
      expect(grant.text, _strings('guide.newGrantNotice'));
      final unknown = ShellNotificationDto.fromPayload(
        PayloadDto({
          'id': 'n3',
          'event': 'no_such_event',
          'payload': <String, Object?>{},
        }),
        _strings,
      );
      expect(unknown.text, isEmpty);
    });
  });
  group('saved filters', () {
    test('label, shares and stored params', () {
      final saved = ShellSavedFilterDto.fromPayload(
        PayloadDto({
          'id': 'f1',
          'name': 'Big papers',
          'mine': false,
          'ownerName': 'Omar',
          'shares': [
            {'id': 'sh1', 'subjectRole': 'cfo'},
          ],
          'params': {
            'q': 'invoice',
            'status': 'IN_REVIEW',
            'amountMin': '5000',
            'payee': 'Delta',
          },
        }),
      );
      expect(saved.label(_strings), contains('Omar'));
      expect(saved.shares.single.label, 'cfo');
      final params = saved.params;
      expect(params.query, 'invoice');
      expect(params.status, 'IN_REVIEW');
      expect(params.filters, {'amountMin': '5000'});
    });
    test('extra filters keep only the known, set keys', () {
      final extra = ShellState.extraFilters({
        'amountMin': '1000',
        'currency': '',
        'payee': 'Delta',
      });
      expect(extra, {'amountMin': '1000'});
    });
  });
  group('counts and views', () {
    test('a missing or non-numeric count reads as zero', () {
      int count(PayloadDto payload) =>
          ShellCountDto.fromPayload(payload, 'total').count;
      expect(count(PayloadDto({'total': 7})), 7);
      expect(count(PayloadDto({'total': '7'})), 0);
      expect(count(const PayloadDto.empty()), 0);
    });
    test('counts compare by value and views carry their title key', () {
      const counts = ShellCounts(unread: 1, pendingChanges: 2);
      expect(counts, const ShellCounts(unread: 1, pendingChanges: 2));
      expect(ShellView.notifications.labelKey, 'navNotifications');
      expect(ShellDocumentSort.waiting.labelKey, 'documents.sortWaiting');
    });
  });
}
