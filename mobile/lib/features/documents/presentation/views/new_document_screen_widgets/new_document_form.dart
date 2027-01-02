import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flow_mobile/core/app/locale_cubit.dart';
import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/widgets/dialogs.dart';
import 'package:flow_mobile/features/documents/data/draft_autosave_store.dart';
import 'package:flow_mobile/features/documents/presentation/cubit/new_document_cubit.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_form_dto.dart';
import 'package:flow_mobile/features/documents/presentation/dtos/new_document_validation_dto.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_form_card.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_form_controller.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_form_page.dart';
import 'package:flow_mobile/features/documents/presentation/views/new_document_screen_widgets/new_document_save.dart';

/// The new-document form. The types, locations and fields all come
/// from the server, so the same permissions and location rules apply
/// as on the web.
class NewDocumentForm extends StatefulWidget {
  const NewDocumentForm({
    super.key,
    required this.types,
    required this.sites,
    required this.canOnBehalf,
    required this.ownerId,
    required this.autosaveStore,
  });

  final bool canOnBehalf;
  final List<DocumentTypeDto> types;
  final List<DocumentSiteDto> sites;
  final String? ownerId;
  final DraftAutosaveStore autosaveStore;

  @override
  State<NewDocumentForm> createState() => _NewDocumentFormState();
}

class _NewDocumentFormState extends State<NewDocumentForm> {
  late final _form = NewDocumentFormController(
    types: widget.types,
    sites: widget.sites,
    autosaveStore: widget.autosaveStore,
    ownerId: widget.ownerId,
    isMounted: () => mounted,
    onChanged: () {
      if (mounted) setState(() {});
    },
  );

  Strings get t => context.read<LocaleCubit>().state;

  @override
  void initState() {
    super.initState();
    _form.restore();
  }

  @override
  void dispose() {
    _form.dispose();
    super.dispose();
  }

  Future<void> _save(bool submit) async {
    final type = _form.type;
    if (type == null || _form.siteId == null) return;
    if (!_form.validate()) return;
    await saveNewDocument(
      context,
      type: type,
      siteId: _form.siteId!,
      onBehalfId: _form.onBehalfId,
      summary: _form.summary.text,
      amountText: _form.amount.text,
      currencyText: _form.currency.text,
      custody: _form.custody,
      values: _form.typedValues,
      submit: submit,
      clearAutosave: _form.autosave.clear,
      isMounted: () => mounted,
    );
  }

  @override
  Widget build(BuildContext context) {
    context.watch<LocaleCubit>(); // rebuild when the language changes
    return BlocSelector<NewDocumentCubit, NewDocumentState, NewDocumentState>(
      selector: (state) => state,
      builder: (context, state) => NewDocumentFormPage(
        t: t,
        card: NewDocumentFormCard(
          t: t,
          types: _form.types,
          sites: _form.sites,
          type: _form.type,
          siteId: _form.siteId,
          canOnBehalf: widget.canOnBehalf,
          onBehalfSelected: _form.onBehalfId != null,
          summaryController: _form.summary,
          amountController: _form.amount,
          currencyController: _form.currency,
          custody: _form.custody,
          onCustodyChanged: _form.setCustody,
          state: state,
          autosaved: _form.autosave.autosaved,
          controllerFor: _form.controllerFor,
          keyFor: _form.keyFor,
          errorFor: (key) => newDocumentErrorLabel(
            key,
            localErrors: _form.errors,
            serverFieldErrors: state.fieldErrors,
            t: t,
          ),
          labelFor: (field) => _form.labelFor(field, t),
          onTypeChanged: _form.changeType,
          onSiteChanged: _form.changeSite,
          onPickOnBehalf: () async {
            final id = await pickPerson(context, title: t('g.onBehalf'));
            if (id != null && mounted) {
              setState(() => _form.onBehalfId = id);
            }
          },
          onSummaryChanged: () => _form.clearError('summary'),
          onAmountChanged: () => _form.clearError('amount'),
          onCurrencyChanged: () => _form.clearError('currency'),
          onFieldChanged: _form.fieldChanged,
          onSave: _save,
        ),
      ),
    );
  }
}
