import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_repository_impl.dart';
import 'package:flow_mobile/features/settings/data/repositories/profile_repository_impl.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/access_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/capabilities_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/doc_types_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/factories_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/users_cubit.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/access_view_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/location_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/users_screen_dto.dart';

import 'support/fake_server.dart';

/// Waits until a resource cubit leaves the loading state.
Future<void> settle(Cubit<ResourceState<dynamic>> cubit) async {
  for (var i = 0; i < 200 && cubit.state is ResourceLoading; i++) {
    await Future<void>.delayed(const Duration(milliseconds: 1));
  }
}

void main() {
  test(
    'AccessCubit loads users and options; saveAccess PUTs the access body',
    () async {
      final (api, calls) = await fakeServerClient(privileged: true);
      final cubit = AccessCubit(AdminRepositoryImpl(api));
      await settle(cubit);
      final state = cubit.state;
      expect(state, isA<ResourceLoaded<AccessData>>());
      expect((state as ResourceLoaded<AccessData>).data.users.length, 1);
      expect(state.data.options.sites.length, 1);
      await cubit.saveAccess(
        'u5',
        const AccessGrantDraft(
          typeCodes: {'CDV'},
          siteIds: {'s1'},
          departmentId: null,
        ),
      );
      expect(calls, contains('PUT /api/v1/access/users/u5'));
      expect(
        calls.any((c) => c.startsWith('BODY') && c.contains('CDV')),
        isTrue,
      );
      await cubit.close();
    },
  );

  test('UsersCubit loads users and every write hits its endpoint', () async {
    final (api, calls) = await fakeServerClient(privileged: true);
    final cubit = UsersCubit(AdminRepositoryImpl(api), includeDisabled: false);
    await settle(cubit);
    expect((cubit.state as ResourceLoaded).data.length, 1);
    await cubit.createUser(
      const NewUserDraft(
        name: 'K K',
        email: 'k@example.com',
        password: 'secret123',
        roleCodes: {'standard_user'},
        siteIds: {},
        departmentId: null,
      ),
    );
    expect(calls, contains('POST /api/v1/users'));
    await cubit.setUserRoles('u5', ['standard_user', 'dept_manager']);
    expect(calls, contains('PUT /api/v1/users/u5/roles'));
    expect(
      calls.any((c) => c.startsWith('BODY') && c.contains('dept_manager')),
      isTrue,
    );
    await cubit.setUserSites('u5', ['s1']);
    expect(calls, contains('PUT /api/v1/users/u5/sites'));
    await cubit.setUserStatus('u5', active: false);
    expect(calls, contains('PATCH /api/v1/access/users/u5/status'));
    expect(
      calls.any((c) => c.startsWith('BODY') && c.contains('disabled')),
      isTrue,
    );
    expect(await cubit.resetPassword('u5'), 'Tmp-12345');
    expect(calls, contains('POST /api/v1/access/users/u5/password-reset'));
    await cubit.endUserSessions('u5');
    expect(calls, contains('DELETE /api/v1/access/users/u5/sessions'));
    await cubit.close();
  });

  test(
    'FactoriesCubit loads sites; createSite POSTs and updateSite PATCHes',
    () async {
      final (api, calls) = await fakeServerClient(privileged: true);
      final cubit = FactoriesCubit(AdminRepositoryImpl(api));
      await settle(cubit);
      expect((cubit.state as ResourceLoaded).data.length, 1);
      await cubit.createSite(
        const LocationDraftDto(
          code: 'F2',
          nameEn: 'Factory 2',
          nameAr: 'Factory 2',
          address: '',
          active: true,
          isNew: true,
        ),
      );
      expect(calls, contains('POST /api/v1/sites'));
      expect(
        calls.any((c) => c.startsWith('BODY') && c.contains('"code":"F2"')),
        isTrue,
      );
      await cubit.updateSite(
        's1',
        const LocationDraftDto(
          code: 'F1',
          nameEn: 'Factory 1',
          nameAr: 'F1',
          address: '',
          active: false,
          isNew: false,
        ),
      );
      expect(calls, contains('PATCH /api/v1/sites/s1'));
      await cubit.close();
    },
  );

  test('DocTypesCubit loads the document types', () async {
    final (api, _) = await fakeServerClient(privileged: true);
    final cubit = DocTypesCubit(AdminRepositoryImpl(api));
    await settle(cubit);
    final data = (cubit.state as ResourceLoaded).data;
    expect(data.length, 1);
    expect(data.first.code, 'CDV');
    await cubit.close();
  });

  test('CapabilitiesCubit loads enforced caps and overrides; save PUTs overrides; read-only PUTs', () async {
    final (api, calls) = await fakeServerClient(privileged: true);
    final admin = AdminRepositoryImpl(api);
    final cubit = CapabilitiesCubit(
      admin,
      ProfileRepositoryImpl(api),
      userId: 'u5',
      roleCodes: const ['standard_user'],
    );
    for (var i = 0; i < 200 && cubit.state.loading; i++) {
      await Future<void>.delayed(const Duration(milliseconds: 1));
    }
    expect(cubit.state.error, isNull);
    expect(cubit.state.caps.length, 2); // only the enforced capabilities
    expect(
      cubit.state.values.effectAt(CapabilitiesCubit.global, 'archive.upload'),
      'allow',
    ); // stored override
    cubit.setValue('communication.dm', 'deny');
    await cubit.save();
    expect(calls, contains('PUT /api/v1/access/users/u5/capabilities'));
    expect(
      calls.any(
        (c) =>
            c.startsWith('BODY') &&
            c.contains('communication.dm') &&
            c.contains('deny'),
      ),
      isTrue,
    );
    await cubit.setReadOnly(true);
    expect(calls, contains('PUT /api/v1/access/users/u5/read-only'));
    await cubit.close();
  });
}
