import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';
import 'package:flow_mobile/features/portal/presentation/cubit/portal_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';

class _FakePortalRepository implements PortalRepository {
  String? lastAction;
  String? lastReason;

  @override
  Future<PayloadDto> connections() async =>
      PayloadDto({'items': <PayloadDto>[]});

  @override
  Future<PayloadDto> connect({
    required String username,
    required String password,
    required String environment,
  }) async => PayloadDto({});

  @override
  Future<void> disconnect(String id) async {}

  @override
  Future<PayloadDto> papers(
    String id, {
    String? query,
    String? type,
    String? from,
    String? to,
  }) async => PayloadDto({'items': <PayloadDto>[]});

  @override
  Future<List<int>> paperPdf(String id, String uuid) async => const [];

  @override
  Future<PayloadDto> act(
    String id,
    String uuid, {
    required String action,
    String? reason,
  }) async {
    lastAction = action;
    lastReason = reason;
    return PayloadDto({'uuid': uuid, 'status': 'rejected', 'action': action});
  }
}

void main() {
  test(
    'the portal cubit controls a paper through the owner connection',
    () async {
      final repo = _FakePortalRepository();
      final notice = NoticeCubit();
      final cubit = PortalCubit(repo, notice);

      final ok = await cubit.act(
        'conn-1',
        'uuid-1',
        action: 'reject',
        reason: 'Wrong receiver',
      );

      expect(ok, isTrue);
      expect(repo.lastAction, 'reject');
      expect(repo.lastReason, 'Wrong receiver');
      expect(notice.state?.messageKey, 'portal.actionDone');
      await cubit.close();
      await notice.close();
    },
  );

  test('portal action and guide strings exist in both languages', () {
    for (final code in ['en', 'ar']) {
      final t = Strings(code);
      for (final key in [
        'portal.accept',
        'portal.reject',
        'portal.cancelPaper',
        'portal.reason',
        'portal.actionDone',
        'portal.controlHint',
      ]) {
        expect(t(key), isNot(key), reason: '$code $key');
      }
      expect(
        t('guide.entry.types.body'),
        contains(code == 'ar' ? 'صح/خطأ' : 'true/false'),
      );
      expect(
        t('guide.entry.portal.body'),
        contains(code == 'ar' ? 'تحكم' : 'control'),
      );
      expect(t('guide.entry.integrations.body'), contains('Navision'));
    }
  });
}
