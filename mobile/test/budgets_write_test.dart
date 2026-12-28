import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/insight/data/repositories/insight_repository_impl.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_dto.dart';
import 'package:flow_mobile/features/insight/presentation/dtos/budget_edit_dto.dart';

const _line = {
  'departmentId': 'dep-1',
  'docTypeId': 'type-1',
  'fiscalYear': 2027,
  'departmentNameEn': 'Finance',
  'typeNameEn': 'Travel',
  'allocated': 1000,
  'spent': 10,
  'consumed': 20,
  'remaining': 970,
  'currency': 'EGP',
};

class _Repo implements InsightRepository {
  @override
  Future<void> authorizeDashboardDownload() async {}
  final saved = <BudgetAllocation>[];
  var reads = 0;
  Object? failure;
  @override
  Future<List<BudgetLineRow>> budgets(int year) async {
    reads++;
    return [BudgetLineRow.fromPayload(const PayloadDto(_line))];
  }

  @override
  Future<void> setBudget(BudgetAllocation allocation) async {
    if (failure case final Object e) throw e;
    saved.add(allocation);
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Api extends ApiClient {
  String? path;
  Object? body;
  @override
  Future<void> put(String path, Object body) async {
    this.path = path;
    this.body = body;
  }
}

void main() {
  group('budget amount parsing', () {
    test('empty and zero clear the limit, as on the web', () {
      expect(parseBudgetAmount(''), 0);
      expect(parseBudgetAmount('  '), 0);
      expect(parseBudgetAmount('0'), 0);
    });
    test('amounts in either digit set, grouped, two places', () {
      expect(parseBudgetAmount('12500'), 12500);
      expect(parseBudgetAmount('12,500.50'), 12500.5);
      expect(parseBudgetAmount('١٢٥٠٠٫٥'), 12500.5);
      expect(parseBudgetAmount('1.006'), 1.01);
    });
    test('refuses what the server would refuse', () {
      expect(parseBudgetAmount('-5'), isNull);
      expect(parseBudgetAmount('abc'), isNull);
      expect(parseBudgetAmount('1.2.3'), isNull);
      expect(parseBudgetAmount('1000000000001'), isNull);
    });
  });
  group('budget card edit gate', () {
    test('editable only with the grant and a fully named line', () {
      const t = Strings('en');
      final line = BudgetLineRow.fromPayload(const PayloadDto(_line));
      final editor = BudgetCardDto.fromRow(line, strings: t, canEdit: true);
      expect(editor.editable, isTrue);
      expect(editor.initialAmount, '1000');
      expect(editor.editLabel, contains('Travel'));
      expect(BudgetCardDto.fromRow(line, strings: t).editable, isFalse);
      final unnamed = BudgetLineRow.fromPayload(
        const PayloadDto({'allocated': 5}),
      );
      expect(
        BudgetCardDto.fromRow(unnamed, strings: t, canEdit: true).editable,
        isFalse,
      );
      expect(
        BudgetCardDto.fromRow(unnamed, strings: t, canEdit: true).initialAmount,
        '5',
      );
    });
    test('edit dto carries the write for the tapped line', () {
      const t = Strings('ar');
      final card = BudgetCardDto.fromRow(
        BudgetLineRow.fromPayload(const PayloadDto(_line)),
        strings: t,
        canEdit: true,
      );
      final edit = BudgetEditDto.fromCard(card);
      expect(edit.hasLimit, isTrue);
      final write = edit.allocationOf(0);
      expect(write.departmentId, 'dep-1');
      expect(write.docTypeId, 'type-1');
      expect(write.fiscalYear, 2027);
      expect(write.allocated, 0);
      expect(write.currency, 'EGP');
    });
  });
  group('BudgetsCubit save', () {
    test('saves, announces, and re-reads the year', () async {
      final repo = _Repo();
      final notice = NoticeCubit();
      final cubit = BudgetsCubit(repo, 2027, notice);
      await pumpEventQueue();
      final ok = await cubit.saveAllocation(
        const BudgetAllocation(
          departmentId: 'dep-1',
          docTypeId: 'type-1',
          fiscalYear: 2027,
          allocated: 2000,
          currency: 'EGP',
        ),
      );
      expect(ok, isTrue);
      expect(repo.saved.single.allocated, 2000);
      expect(repo.reads, 2);
      expect(notice.state?.messageKey, 'budgetsSaved');
      await cubit.close();
      await notice.close();
    });
    test('a refusal is shown and nothing is re-read as saved', () async {
      final repo = _Repo()..failure = Exception('forbidden');
      final notice = NoticeCubit();
      final cubit = BudgetsCubit(repo, 2027, notice);
      await pumpEventQueue();
      final ok = await cubit.saveAllocation(
        const BudgetAllocation(
          departmentId: 'dep-1',
          docTypeId: 'type-1',
          fiscalYear: 2027,
          allocated: 1,
          currency: 'EGP',
        ),
      );
      expect(ok, isFalse);
      expect(repo.saved, isEmpty);
      expect(repo.reads, 1);
      expect(notice.state?.failure, isNotNull);
      await cubit.close();
      await notice.close();
    });
  });
  test('repository PUTs the web write to /budgets', () async {
    final api = _Api();
    await InsightRepositoryImpl(api).setBudget(
      const BudgetAllocation(
        departmentId: 'dep-1',
        docTypeId: 'type-1',
        fiscalYear: 2027,
        allocated: 0,
        currency: 'EGP',
      ),
    );
    expect(api.path, '/budgets');
    expect(api.body, {
      'departmentId': 'dep-1',
      'docTypeId': 'type-1',
      'fiscalYear': 2027,
      'allocated': 0,
      'currency': 'EGP',
    });
  });
}
