import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/cycle_board_cubit.dart';

import 'settings_cycle_editor_fakes.dart';

/// A board cubit loaded from the fakes, ready for the extras tests.
Future<CycleBoardCubit> loadedCubit(FakeCycleAdmin admin) async {
  final cubit = CycleBoardCubit(
    admin,
    FakeCycleProfile(),
    FakeCycleCollaboration(),
    NoticeCubit(),
    typeCode: 'CDV',
  );
  await cubit.stream.firstWhere((s) => s is ResourceLoaded<CycleBoardData>);
  return cubit;
}

CycleBoardData dataOf(CycleBoardCubit cubit) =>
    (cubit.state as ResourceLoaded<CycleBoardData>).data;
