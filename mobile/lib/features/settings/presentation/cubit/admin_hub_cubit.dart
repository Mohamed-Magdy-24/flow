import 'package:flow_mobile/core/cubit/resource_cubit.dart';
import 'package:flow_mobile/core/error/error_reporting.dart';
import 'package:flow_mobile/features/pending_changes/domain/repositories/pending_change_repository.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/admin_hub_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';

/// The admin hub (#34): the signed-in account decides which rows
/// show, exactly as the web hub gates them. The pending-changes
/// count is best-effort, as on the web — a refusal there loses the
/// badge, never the hub.
class AdminHubCubit extends ResourceCubit<AdminHubViewDto> {
  AdminHubCubit(ProfileRepository profile, PendingChangeRepository pending)
    : super(() async {
        final account = ShellAccountDto.fromMe(await profile.me());
        var pendingChanges = 0;
        if (account.capabilities.canCheckPendingChanges) {
          try {
            pendingChanges = (await pending.queue()).pending;
          } catch (error, stack) {
            FlowErrorLog.swallowed('adminHub.pending', error, stack);
          }
        }
        return AdminHubViewDto.forAccount(
          account,
          pendingChanges: pendingChanges,
        );
      });
}
