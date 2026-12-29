import 'package:flutter/widgets.dart';
import 'package:get_it/get_it.dart';

import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/theme/theme_cubit.dart';
import 'package:flow_mobile/features/access_requests/data/repositories/access_request_repository_impl.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/pending_changes/data/repositories/pending_change_repository_impl.dart';
import 'package:flow_mobile/features/pending_changes/domain/repositories/pending_change_repository.dart';
import 'package:flow_mobile/features/rules/data/repositories/rules_repository_impl.dart';
import 'package:flow_mobile/features/rules/domain/repositories/rules_repository.dart';
import 'package:flow_mobile/features/archive/data/repositories/archive_repository_impl.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/auth/data/repositories/auth_repository_impl.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/features/automation/data/repositories/automation_repository_impl.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/documents/data/offline_paper_cache.dart';
import 'package:flow_mobile/features/documents/data/repositories/document_repository_impl.dart';
import 'package:flow_mobile/features/documents/data/repositories/paper_eta_repository_impl.dart';
import 'package:flow_mobile/features/documents/data/repositories/paper_chat_repository_impl.dart';
import 'package:flow_mobile/features/documents/data/repositories/paper_extras_repository_impl.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_eta_repository.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_chat_repository.dart';
import 'package:flow_mobile/features/documents/domain/repositories/paper_extras_repository.dart';
import 'package:flow_mobile/features/home/data/repositories/home_repository_impl.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/insight/data/repositories/insight_repository_impl.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/messages/data/repositories/messaging_repository_impl.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/portal/data/repositories/portal_repository_impl.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';
import 'package:flow_mobile/features/productivity/data/repositories/productivity_repository_impl.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/push/push_service.dart';
import 'package:flow_mobile/features/settings/data/repositories/admin_repository_impl.dart';
import 'package:flow_mobile/features/settings/data/repositories/collaboration_repository_impl.dart';
import 'package:flow_mobile/features/settings/data/repositories/profile_repository_impl.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/data/repositories/two_factor_repository_impl.dart';
import 'package:flow_mobile/features/settings/domain/repositories/two_factor_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/collaboration_cubit.dart';
import 'package:flow_mobile/features/shell/data/repositories/shell_repository_impl.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/tracking/data/repositories/tracking_repository_impl.dart';
import 'package:flow_mobile/features/tracking/domain/repositories/tracking_repository.dart';

final GetIt getIt = GetIt.instance;

void configureDependencies({ApiClient? api, bool reset = true}) {
  if (reset) getIt.reset(dispose: false);
  getIt.registerLazySingleton<TokenStore>(() => const SecureTokenStore());
  getIt.registerLazySingleton<ApiClient>(
    () => api ?? ApiClient(storage: getIt<TokenStore>()),
  );
  getIt.registerLazySingleton<ThemeCubit>(ThemeCubit.new);
  getIt.registerLazySingleton<NoticeCubit>(NoticeCubit.new);
  getIt.registerLazySingleton<AuthRepository>(
    () => AuthRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<ArchiveRepository>(
    () => ArchiveRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<PortalRepository>(
    () => PortalRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<AccessRequestRepository>(
    () => AccessRequestRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<PendingChangeRepository>(
    () => PendingChangeRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<RulesRepository>(
    () => RulesRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<AutomationRepository>(
    () => AutomationRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<InsightRepository>(
    () => InsightRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<ProfileRepository>(
    () => ProfileRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<TwoFactorRepository>(
    () => TwoFactorRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<CollaborationRepository>(
    () => CollaborationRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<MessagingRepository>(
    () => MessagingRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<TrackingRepository>(
    () => TrackingRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<ShellRepository>(
    () => ShellRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<HomeRepository>(
    () => HomeRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<AdminRepository>(
    () => AdminRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<DocumentRepository>(
    () => DocumentRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<PaperExtrasRepository>(
    () => PaperExtrasRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<PaperChatRepository>(
    () => PaperChatRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<PaperEtaRepository>(
    () => PaperEtaRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<ProductivityRepository>(
    () => ProductivityRepositoryImpl(getIt<ApiClient>()),
  );
  getIt.registerLazySingleton<OfflinePaperCache>(
    () => const OfflinePaperCache(SecurePaperCacheStore()),
  );
  // Offline papers clear on sign-out, whichever path signs out.
  getIt<ApiClient>().onLogout = () => getIt<OfflinePaperCache>().clear();
  getIt.registerLazySingleton<PushService>(
    () => PushService(getIt<ApiClient>()),
  );
  getIt.registerFactory<AuthCubit>(() => AuthCubit(getIt<AuthRepository>()));
  getIt.registerFactory<CollaborationCubit>(
    () => CollaborationCubit(
      getIt<CollaborationRepository>(),
      getIt<NoticeCubit>(),
    ),
  );
  getIt.registerFactoryParam<LocaleCubit, String?, void>(
    (deviceLanguage, _) => LocaleCubit(
      deviceLanguage ??
          WidgetsBinding.instance.platformDispatcher.locale.languageCode,
    ),
  );
}
