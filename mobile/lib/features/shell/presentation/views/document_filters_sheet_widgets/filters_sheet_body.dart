import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_account_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_list_dto.dart';
import 'package:flow_mobile/features/shell/presentation/dtos/shell_saved_filter_dto.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet_widgets/filter_fields.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet_widgets/saved_filters_list.dart';
import 'package:flow_mobile/features/shell/presentation/views/document_filters_sheet_widgets/filter_controllers.dart';
import 'package:material_ui/material_ui.dart';

/// The sheet's fields, actions and saved filters, in one scroll view.
class FiltersSheetBody extends StatelessWidget {
  const FiltersSheetBody({
    super.key,
    required this.strings,
    required this.controllers,
    required this.people,
    required this.sites,
    required this.savedFilters,
    required this.creatorId,
    required this.handlerId,
    required this.siteId,
    required this.onCreatorChanged,
    required this.onHandlerChanged,
    required this.onSiteChanged,
    required this.onApply,
    required this.onClear,
    required this.onSave,
    required this.onApplySaved,
    required this.onRenameSaved,
    required this.onUpdateSaved,
    required this.onShareSaved,
    required this.onDeleteSaved,
  });

  final Strings strings;
  final ShellFilterControllers controllers;
  final List<ShellPersonDto> people;
  final List<ShellSiteDto> sites;
  final List<ShellSavedFilterDto> savedFilters;
  final String creatorId;
  final String handlerId;
  final String siteId;
  final ValueChanged<String> onCreatorChanged;
  final ValueChanged<String> onHandlerChanged;
  final ValueChanged<String> onSiteChanged;
  final VoidCallback onApply;
  final VoidCallback onClear;
  final VoidCallback onSave;
  final void Function(ShellSavedFilterDto saved) onApplySaved;
  final void Function(ShellSavedFilterDto saved) onRenameSaved;
  final void Function(ShellSavedFilterDto saved) onUpdateSaved;
  final void Function(ShellSavedFilterDto saved) onShareSaved;
  final void Function(ShellSavedFilterDto saved) onDeleteSaved;

  @override
  Widget build(BuildContext context) => SafeArea(
    child: Padding(
      padding: EdgeInsets.only(
        left: Tk.s4,
        right: Tk.s4,
        top: Tk.s4,
        bottom: MediaQuery.of(context).viewInsets.bottom + Tk.s4,
      ),
      child: SingleChildScrollView(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              strings('documents.moreFilters'),
              style: flowText(Tk.tLg, w: FontWeight.w600),
            ),
            const SizedBox(height: Tk.s4),
            FilterRangeFields(strings: strings, controllers: controllers),
            const SizedBox(height: Tk.s3),
            FilterPeoplePickers(
              strings: strings,
              people: people,
              sites: sites,
              creatorId: creatorId,
              handlerId: handlerId,
              siteId: siteId,
              onCreatorChanged: onCreatorChanged,
              onHandlerChanged: onHandlerChanged,
              onSiteChanged: onSiteChanged,
            ),
            const SizedBox(height: Tk.s4),
            FilterSheetActions(
              strings: strings,
              onApply: onApply,
              onClear: onClear,
              onSave: onSave,
            ),
            const SizedBox(height: Tk.s5),
            SavedFiltersList(
              strings: strings,
              savedFilters: savedFilters,
              onApply: onApplySaved,
              onRename: onRenameSaved,
              onUpdate: onUpdateSaved,
              onShare: onShareSaved,
              onDelete: onDeleteSaved,
            ),
          ],
        ),
      ),
    ),
  );
}
