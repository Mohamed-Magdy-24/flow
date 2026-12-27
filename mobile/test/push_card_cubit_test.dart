import 'package:flutter_test/flutter_test.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/push/push_service.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/push_card_cubit.dart';

class _Push extends PushService {
  _Push() : super(ApiClient());

  int refreshes = 0;
  int tests = 0;
  bool failTest = false;

  @override
  Future<void> refresh() async => refreshes++;

  @override
  Future<void> sendTest() async {
    tests++;
    if (failTest) throw Exception('refused');
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();
  test('push card refreshes on appear and reports the test', () async {
    final push = _Push();
    final notice = NoticeCubit();
    final cubit = PushCardCubit(push, notice);
    await pumpEventQueue();
    expect(push.refreshes, 1);

    await cubit.test();
    expect(push.tests, 1);
    expect(notice.state?.messageKey, 'push.testSent');
    expect(cubit.state.testing, isFalse);

    push.failTest = true;
    await cubit.test();
    expect(notice.state?.failure, isNotNull);
    expect(cubit.state.testing, isFalse);
    await cubit.close();
    await notice.close();
  });
}
