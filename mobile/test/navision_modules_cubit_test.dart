import 'dart:async';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/navision_modules_cubit.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_record_dto.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/navision_view_dto.dart';
import 'package:flow_mobile/features/archive/presentation/views/navision_modules_screen_widgets/navision_modules_failure_banner.dart';
const _first = NavisionModuleDto(
  integrationId: 'i1',
  sourceId: 's1',
  label: 'Items',
);
const _second = NavisionModuleDto(
  integrationId: 'i1',
  sourceId: 's2',
  label: 'Vendors',
);

class _FakeArchive implements ArchiveRepository {
  bool failModules = false;
  bool failRecords = false;
  bool failWrite = false;
  Completer<void>? gate;
  int moduleReads = 0;
  int recordReads = 0;
  int writes = 0;
  final queries = <String?>[];

  @override
  Future<List<NavisionModuleDto>> navModules() async {
    moduleReads++;
    if (failModules) throw Exception('unreachable');
    return const [_first, _second];
  }

  @override
  Future<NavisionRecordsDto> navModuleRecords(
    String integrationId,
    String sourceId, {
    String? query,
  }) async {
    recordReads++;
    queries.add(query);
    await gate?.future;
    if (failRecords) throw Exception('unreachable');
    return NavisionRecordsDto(
      records: [NavisionRecordDto(key: '$sourceId-1', fields: const [])],
      writable: true,
    );
  }

  @override
  Future<void> navModuleWrite(String i, String s, NavisionWriteDto b) async {
    writes++;
    if (failWrite) throw Exception('refused');
  }

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

NavisionModulesCubit _cubit(
  _FakeArchive api, {
  NoticeCubit? notice,
  Duration poll = const Duration(hours: 1),
  bool Function()? isForeground,
}) => NavisionModulesCubit(
  api,
  notice ?? NoticeCubit(),
  pollInterval: poll,
  isForeground: isForeground,
);

void main() {
  test('loads the modules and the first module records', () async {
    final cubit = _cubit(_FakeArchive());
    await pumpEventQueue();
    expect(cubit.state.modules.length, 2);
    expect(cubit.state.selected, _first);
    expect(cubit.state.records.single.key, 's1-1');
    expect(cubit.state.loaded && cubit.state.writable, isTrue);
    expect(cubit.state.failure, isNull);
    await cubit.close();
  });
  test('poll ticks never overlap a slow read', () async {
    final api = _FakeArchive();
    final cubit = _cubit(api, poll: const Duration(milliseconds: 20));
    await pumpEventQueue();
    api.gate = Completer<void>();
    final before = api.recordReads;
    await Future<void>.delayed(const Duration(milliseconds: 95));
    expect(api.recordReads, before + 1);
    api.gate!.complete();
    api.gate = null;
    await pumpEventQueue();
    await cubit.close();
  });
  test('polling pauses in the background, explicit refresh does not', () async {
    final api = _FakeArchive();
    var foreground = false;
    final cubit = _cubit(
      api,
      poll: const Duration(milliseconds: 20),
      isForeground: () => foreground,
    );
    await pumpEventQueue();
    final before = api.recordReads;
    await Future<void>.delayed(const Duration(milliseconds: 75));
    expect(api.recordReads, before);
    await cubit.refresh();
    expect(api.recordReads, before + 1);
    foreground = true;
    await Future<void>.delayed(const Duration(milliseconds: 55));
    expect(api.recordReads, greaterThan(before + 1));
    await cubit.close();
  });
  test('a failed poll surfaces and keeps records, retry clears it', () async {
    final api = _FakeArchive();
    final cubit = _cubit(api, poll: const Duration(milliseconds: 20));
    await pumpEventQueue();
    api.failRecords = true;
    await Future<void>.delayed(const Duration(milliseconds: 55));
    expect(cubit.state.failure, isA<NetworkFailure>());
    expect(cubit.state.records.single.key, 's1-1');
    api.failRecords = false;
    await cubit.retry();
    expect(cubit.state.failure, isNull);
    await cubit.close();
  });
  test('a failed modules read surfaces, retry reloads everything', () async {
    final api = _FakeArchive()..failModules = true;
    final cubit = _cubit(api);
    await pumpEventQueue();
    expect(cubit.state.failure, isA<NetworkFailure>());
    expect(cubit.state.modules.isEmpty && !cubit.state.loaded, isTrue);
    api.failModules = false;
    await cubit.retry();
    expect(cubit.state.failure, isNull);
    expect(cubit.state.records.single.key, 's1-1');
    await cubit.close();
  });
  test('a module switch is never hidden by a poll already running', () async {
    final api = _FakeArchive();
    final cubit = _cubit(api, poll: const Duration(milliseconds: 20));
    await pumpEventQueue();
    api.gate = Completer<void>();
    await Future<void>.delayed(const Duration(milliseconds: 35));
    cubit.select(_second);
    api.gate!.complete();
    api.gate = null;
    await pumpEventQueue();
    expect(cubit.state.selected, _second);
    expect(cubit.state.records.single.key, 's2-1');
    await cubit.close();
  });
  test('search trims, write re-reads, refused write says why', () async {
    final api = _FakeArchive();
    final notice = NoticeCubit();
    final cubit = _cubit(api, notice: notice);
    await pumpEventQueue();
    cubit.search('  bolt  ');
    await pumpEventQueue();
    expect(api.queries.last, 'bolt');
    cubit.search('   ');
    await pumpEventQueue();
    expect(api.queries.last, isNull);
    final before = api.recordReads;
    await cubit.write(const NavisionWriteDto.delete('s1-1'));
    expect(api.writes, 1);
    expect(api.recordReads, before + 1);
    api.failWrite = true;
    await cubit.write(const NavisionWriteDto.delete('s1-1'));
    expect(notice.state, isNotNull);
    await cubit.close();
    await notice.close();
  });
  testWidgets('the failure banner speaks the active language', (tester) async {
    var retries = 0;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: NavisionModulesFailureBanner(
            strings: const Strings('ar'),
            failure: const NetworkFailure(),
            onRetry: () => retries++,
          ),
        ),
      ),
    );
    expect(find.text(const Strings('ar')('network')), findsOneWidget);
    expect(find.text(const Strings('en')('retry')), findsNothing);
    await tester.tap(find.text(const Strings('ar')('retry')));
    expect(retries, 1);
  });
}
