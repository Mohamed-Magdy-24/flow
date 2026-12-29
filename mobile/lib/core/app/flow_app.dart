import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/features/automation/domain/repositories/automation_repository.dart';
import 'package:flow_mobile/features/insight/domain/repositories/insight_repository.dart';
import 'package:flow_mobile/features/access_requests/domain/repositories/access_request_repository.dart';
import 'package:flow_mobile/features/pending_changes/domain/repositories/pending_change_repository.dart';
import 'package:flow_mobile/features/rules/domain/repositories/rules_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/collaboration_repository.dart';
import 'package:flow_mobile/features/documents/data/offline_paper_cache.dart';
import 'package:flow_mobile/features/documents/domain/repositories/document_repository.dart';
import 'package:flow_mobile/features/messages/domain/repositories/messaging_repository.dart';
import 'package:flow_mobile/features/tracking/domain/repositories/tracking_repository.dart';
import 'package:flow_mobile/features/shell/domain/repositories/shell_repository.dart';
import 'package:flow_mobile/features/home/domain/repositories/home_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/two_factor_repository.dart';
import 'package:flow_mobile/features/settings/presentation/cubit/collaboration_cubit.dart';
import 'package:flow_mobile/features/archive/domain/repositories/archive_repository.dart';
import 'package:flow_mobile/features/portal/domain/repositories/portal_repository.dart';
import 'package:flow_mobile/features/auth/domain/repositories/auth_repository.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/auth_cubit.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/push/push_service.dart';
import 'package:flow_mobile/core/di/service_locator.dart';
import 'package:flow_mobile/core/app/flow_material_app.dart';

/// Builds the repositories and the app-wide cubits once. Everything below reads them with context.read.
class AppProviders extends StatelessWidget {
  const AppProviders({
    super.key,
    required this.api,
    required this.child,
    this.deviceLanguage,
  });
  final ApiClient api;
  final Widget child;
  final String? deviceLanguage;

  @override
  Widget build(BuildContext context) {
    if (!getIt.isRegistered<ApiClient>() || getIt<ApiClient>() != api) {
      configureDependencies(api: api);
    }
    return AppRepositoryProviders(
      child: AppBlocProviders(deviceLanguage: deviceLanguage, child: child),
    );
  }
}

/// Every repository, provided once from the service locator.
class AppRepositoryProviders extends StatelessWidget {
  const AppRepositoryProviders({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => MultiRepositoryProvider(
    providers: [
      RepositoryProvider<ApiClient>.value(value: getIt<ApiClient>()),
      RepositoryProvider<AuthRepository>.value(value: getIt<AuthRepository>()),
      RepositoryProvider<ArchiveRepository>.value(
        value: getIt<ArchiveRepository>(),
      ),
      RepositoryProvider<PortalRepository>.value(
        value: getIt<PortalRepository>(),
      ),
      RepositoryProvider<AccessRequestRepository>.value(
        value: getIt<AccessRequestRepository>(),
      ),
      RepositoryProvider<PendingChangeRepository>.value(
        value: getIt<PendingChangeRepository>(),
      ),
      RepositoryProvider<RulesRepository>.value(
        value: getIt<RulesRepository>(),
      ),
      RepositoryProvider<AutomationRepository>.value(
        value: getIt<AutomationRepository>(),
      ),
      RepositoryProvider<InsightRepository>.value(
        value: getIt<InsightRepository>(),
      ),
      RepositoryProvider<ProfileRepository>.value(
        value: getIt<ProfileRepository>(),
      ),
      RepositoryProvider<TwoFactorRepository>.value(
        value: getIt<TwoFactorRepository>(),
      ),
      RepositoryProvider<CollaborationRepository>.value(
        value: getIt<CollaborationRepository>(),
      ),
      RepositoryProvider<MessagingRepository>.value(
        value: getIt<MessagingRepository>(),
      ),
      RepositoryProvider<TrackingRepository>.value(
        value: getIt<TrackingRepository>(),
      ),
      RepositoryProvider<ShellRepository>.value(
        value: getIt<ShellRepository>(),
      ),
      RepositoryProvider<HomeRepository>.value(value: getIt<HomeRepository>()),
      RepositoryProvider<AdminRepository>.value(
        value: getIt<AdminRepository>(),
      ),
      RepositoryProvider<DocumentRepository>.value(
        value: getIt<DocumentRepository>(),
      ),
      RepositoryProvider<ProductivityRepository>.value(
        value: getIt<ProductivityRepository>(),
      ),
      RepositoryProvider<OfflinePaperCache>.value(
        value: getIt<OfflinePaperCache>(),
      ),
      RepositoryProvider<PushService>.value(value: getIt<PushService>()),
    ],
    child: child,
  );
}

/// The app-wide cubits, provided once.
class AppBlocProviders extends StatelessWidget {
  const AppBlocProviders({super.key, this.deviceLanguage, required this.child});

  final String? deviceLanguage;
  final Widget child;

  @override
  Widget build(BuildContext context) => MultiBlocProvider(
    providers: [
      BlocProvider<ThemeCubit>.value(value: getIt<ThemeCubit>()),
      BlocProvider(
        create: (_) => LocaleCubit(
          deviceLanguage ??
              WidgetsBinding.instance.platformDispatcher.locale.languageCode,
        ),
      ),
      BlocProvider<NoticeCubit>.value(value: getIt<NoticeCubit>()),
      BlocProvider<CollaborationCubit>.value(
        value: getIt<CollaborationCubit>(),
      ),
      BlocProvider<AuthCubit>.value(value: getIt<AuthCubit>()),
    ],
    child: child,
  );
}

class FlowApp extends StatelessWidget {
  const FlowApp({super.key, required this.api});
  final ApiClient api;

  @override
  Widget build(BuildContext context) =>
      AppProviders(api: api, child: const FlowMaterialApp());
}
