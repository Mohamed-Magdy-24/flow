import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/dtos/archive_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/settings_user_dto.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/messages/domain/entities/message_dtos.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/entities/delegation.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/insight/domain/entities/insight_rows.dart';
import 'package:flow_mobile/core/domain/site_dto.dart';

import 'part_1_fakes.dart';

/// Captured structured log lines for one test.
late List<String> lines;

void main() {
  setUp(() {
    lines = [];
    FlowErrorLog.sink = lines.add;
  });
  tearDown(() => FlowErrorLog.sink = debugPrint);

  bool loggedAll(List<String> parts) =>
      lines.any((l) => parts.every(l.contains));

  group('error reporting', () {
    test('describe never logs a server body', () {
      final text = FlowErrorLog.describe(
        ApiException(
          403,
          PayloadDto({
            'error': {'code': 'forbidden', 'detail': 'secret-value'},
          }),
        ),
      );
      expect(text, contains('status=403'));
      expect(text, contains('code=forbidden'));
      expect(text, isNot(contains('secret-value')));
    });

    test('BlocObserver logs an error escaping a cubit', () async {
      final previous = Bloc.observer;
      Bloc.observer = const FlowBlocObserver();
      addTearDown(() => Bloc.observer = previous);
      final cubit = ResourceCubit<int>(() async => 1);
      const FlowBlocObserver().onError(
        cubit,
        StateError('boom'),
        StackTrace.current,
      );
      expect(
        loggedAll(['level=error', 'bloc:ResourceCubit<int>', 'boom']),
        isTrue,
      );
      await cubit.close();
    });

    test('installErrorReporting wires framework and platform hooks', () {
      final previousObserver = Bloc.observer;
      final previousFlutter = FlutterError.onError;
      final previousPlatform = PlatformDispatcher.instance.onError;
      addTearDown(() {
        Bloc.observer = previousObserver;
        FlutterError.onError = previousFlutter;
        PlatformDispatcher.instance.onError = previousPlatform;
      });
      FlutterError.onError = (_) {};
      installErrorReporting();
      expect(Bloc.observer, isA<FlowBlocObserver>());
      FlutterError.onError!(
        FlutterErrorDetails(exception: StateError('frame')),
      );
      expect(loggedAll(['source=flutter', 'frame']), isTrue);
      expect(
        PlatformDispatcher.instance.onError!(
          StateError('plat'),
          StackTrace.current,
        ),
        isTrue,
      );
      expect(loggedAll(['source=platform', 'plat']), isTrue);
    });
  });
}
