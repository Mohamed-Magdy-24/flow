import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/utils/json.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/archive/presentation/cubit/archive_list_cubit.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/home/domain/entities/home_summary.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/home/presentation/cubit/home_cubit.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/insight/presentation/cubit/insight_cubits.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/messages/presentation/cubit/contacts_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/delegations_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/notification_prefs_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';

/// Captured structured log lines for one test.
late List<String> lines;

void main() {
  setUp(() {
    lines = [];
    FlowErrorLog.sink = lines.add;
  });
  tearDown(() => FlowErrorLog.sink = debugPrint);

  group('error reporting', () {
    test('describe never logs a server body', () {
      final text = FlowErrorLog.describe(
        ApiException(403, {
          'error': {'code': 'forbidden', 'detail': 'secret-value'},
        }),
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
        lines.any(
          (l) =>
              l.contains('level=error') &&
              l.contains('bloc:ResourceCubit<int>') &&
              l.contains('boom'),
        ),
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
      expect(
        lines.any((l) => l.contains('source=flutter') && l.contains('frame')),
        isTrue,
      );
      expect(
        PlatformDispatcher.instance.onError!(
          StateError('plat'),
          StackTrace.current,
        ),
        isTrue,
      );
      expect(
        lines.any((l) => l.contains('source=platform') && l.contains('plat')),
        isTrue,
      );
    });
  });
}
