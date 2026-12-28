import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/shell/domain/entities/document_filter_params.dart';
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
      final account = ShellAccountDto.fromMe(
        MeAccount.fromPayload(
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
        ),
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
      final account = ShellAccountDto.fromMe(
        MeAccount.fromPayload(
          PayloadDto({
            'roles': ['cfo'],
            'sites': [
              {'id': 's1', 'code': 'BNF', 'nameEn': 'First', 'nameAr': 'الأول'},
              {'id': 's2', 'nameEn': 'Second'},
            ],
            'effective': {'configTransfer': true},
          }),
        ),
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
      const account = ShellAccountDto.empty();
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
      );
      expect(doc, isNotNull);
      expect(doc!.statusLabel(_strings), _strings('IN_REVIEW'));
      expect(doc.amountLabel, contains('12,500'));
      expect(doc.totalSteps, 3);
      expect(doc.showStageStrip, isTrue);
      expect(doc.stepLabel, contains('2/3'));
    });
    test('rows without an id or status are left out', () {
      expect(
        ShellDocumentDto.fromPayload(PayloadDto({'status': 'DRAFT'})),
        isNull,
      );
      expect(ShellDocumentDto.fromPayload(PayloadDto({'id': 'd1'})), isNull);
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
      );
      expect(note.unread, isTrue);
      expect(note.documentId, 'd1');
      expect(note.text(_strings), contains(_strings('type.CDV')));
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
      );
      expect(grant.opensGuide, isTrue);
      expect(grant.unread, isFalse);
      expect(grant.text(_strings), _strings('guide.newGrantNotice'));
      final unknown = ShellNotificationDto.fromPayload(
        PayloadDto({
          'id': 'n3',
          'event': 'no_such_event',
          'payload': <String, Object?>{},
        }),
      );
      expect(unknown.text(_strings), isEmpty);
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
      expect(params.filters, const DocumentFilterParams({'amountMin': '5000'}));
    });
    test('extra filters keep only the known, set keys', () {
      final extra = ShellState.extraFilters(
        const DocumentFilterParams({
          'amountMin': '1000',
          'currency': '',
          'payee': 'Delta',
        }),
      );
      expect(extra, const DocumentFilterParams({'amountMin': '1000'}));
    });
  });
}
