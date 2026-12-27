import 'dart:async';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flutter_test/flutter_test.dart';

PayloadDto _doc(String summary) =>
    PayloadDto({'id': 'd1', 'status': 'IN_REVIEW', 'summary': summary});

class _Docs implements DocumentRepository {
  int getCalls = 0;
  Completer<PayloadDto>? gate;
  Object? failure;
  String summary = 'v1';

  @override
  Future<PayloadDto> get(String id) {
    getCalls++;
    final pending = gate;
    if (pending != null) return pending.future;
    final error = failure;
    if (error != null) return Future.error(error);
    return Future.value(_doc(summary));
  }

  @override
  Future<List<dynamic>> attachments(String id) async => const [];

  @override
  Future<PayloadDto> links(String id) async => const PayloadDto.empty();

  @override
  Future<List<int>> signatureBytes(String id, int stepNo, int revision) async =>
      [1, 2, 3];

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Profile implements ProfileRepository {
  @override
  Future<PayloadDto> me() async =>
      const PayloadDto({'effective': <String, dynamic>{}});

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

DocumentCubit _cubit(
  _Docs docs, {
  bool Function()? isForeground,
  Duration pollInterval = const Duration(hours: 1),
}) => DocumentCubit(
  docs,
  _Profile(),
  NoticeCubit(),
  'd1',
  pollInterval: pollInterval,
  isForeground: isForeground ?? () => true,
  clock: () => DateTime.utc(2026, 12, 27, 12),
);

Future<DocumentDetail> _loaded(DocumentCubit cubit) async {
  await cubit.stream.firstWhere((s) => s is ResourceLoaded<DocumentDetail>);
  return (cubit.state as ResourceLoaded<DocumentDetail>).data;
}

void main() {
  test('silent ticks coalesce and an explicit reload queues once, '
      'invalidating the in-flight emit', () async {
    final docs = _Docs()..gate = Completer<PayloadDto>();
    final cubit = _cubit(docs);
    final emitted = <String>[];
    final sub = cubit.stream.listen((state) {
      if (state is ResourceLoaded<DocumentDetail>) {
        emitted.add(state.data.doc.string('summary') ?? '');
      }
    });
    // The constructor read is in flight; ticks join it, the explicit
    // reload queues behind it exactly once.
    final tick = cubit.reload(silent: true);
    final explicit = cubit.reload();
    final explicitAgain = cubit.reload();
    expect(identical(explicit, explicitAgain), isTrue);
    docs.gate!.complete(_doc('stale-v1'));
    docs.gate = null;
    docs.summary = 'fresh-v2';
    await tick;
    await explicit;
    await Future<void>.delayed(Duration.zero);
    expect(docs.getCalls, 2);
    expect(emitted, ['fresh-v2']);
    await sub.cancel();
    await cubit.close();
  });

  test('polling pauses in the background and resumes in foreground', () async {
    final docs = _Docs();
    var foreground = false;
    final cubit = _cubit(
      docs,
      isForeground: () => foreground,
      pollInterval: const Duration(milliseconds: 10),
    );
    await _loaded(cubit);
    await Future<void>.delayed(const Duration(milliseconds: 55));
    expect(docs.getCalls, 1);
    foreground = true;
    final deadline = DateTime.now().add(const Duration(seconds: 2));
    while (docs.getCalls < 2 && DateTime.now().isBefore(deadline)) {
      await Future<void>.delayed(const Duration(milliseconds: 5));
    }
    expect(docs.getCalls, greaterThanOrEqualTo(2));
    await cubit.close();
  });

  test(
    'a failed silent refresh marks the copy stale, success clears it',
    () async {
      final docs = _Docs();
      final cubit = _cubit(docs);
      final first = await _loaded(cubit);
      expect(first.isStale, isFalse);
      expect(first.lastRefreshedAt, DateTime.utc(2026, 12, 27, 12));

      docs.failure = StateError('offline');
      await cubit.reload(silent: true);
      final stale = (cubit.state as ResourceLoaded<DocumentDetail>).data;
      expect(stale.isStale, isTrue);
      expect(stale.staleSince, DateTime.utc(2026, 12, 27, 12));
      expect(stale.doc.string('summary'), 'v1');

      docs.failure = null;
      docs.summary = 'v2';
      await cubit.reload(silent: true);
      final fresh = (cubit.state as ResourceLoaded<DocumentDetail>).data;
      expect(fresh.isStale, isFalse);
      expect(fresh.doc.string('summary'), 'v2');
      await cubit.close();
    },
  );

  test('closing during a read emits nothing and does not throw', () async {
    final docs = _Docs()..gate = Completer<PayloadDto>();
    final cubit = _cubit(docs);
    await cubit.close();
    docs.gate!.complete(_doc('late'));
    await Future<void>.delayed(Duration.zero);
    expect(cubit.state, isA<ResourceLoading<DocumentDetail>>());
  });

  test('NewDocumentCubit closed during create does not emit', () async {
    final docs = _CreateDocs();
    final cubit = NewDocumentCubit(docs);
    final saving = cubit.save(
      const DocumentDraft(
        typeCode: 'CDV',
        siteId: 's1',
        summary: 'x',
        payload: PayloadDto.empty(),
      ),
      submit: false,
    );
    await cubit.close();
    docs.gate.complete(const PayloadDto({'id': 'd9', 'version': 1}));
    final outcome = await saving;
    expect(outcome?.draftId, 'd9');
  });

  test('a creation answer without an id is a failure, not a crash', () async {
    final docs = _CreateDocs()..gate.complete(const PayloadDto({'version': 1}));
    final cubit = NewDocumentCubit(docs);
    final outcome = await cubit.save(
      const DocumentDraft(
        typeCode: 'CDV',
        siteId: 's1',
        summary: 'x',
        payload: PayloadDto.empty(),
      ),
      submit: false,
    );
    expect(outcome, isNull);
    expect(cubit.state.errorKey, isNotNull);
    await cubit.close();
  });
}

class _CreateDocs implements DocumentRepository {
  final gate = Completer<PayloadDto>();

  @override
  Future<PayloadDto> create(PayloadDto draft, {String? idempotencyKey}) =>
      gate.future;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
