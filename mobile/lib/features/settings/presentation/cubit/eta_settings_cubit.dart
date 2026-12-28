import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:flow_mobile/core/cubit/notice_cubit.dart';
import 'package:flow_mobile/features/settings/domain/repositories/admin_repository.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_settings_dto.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_tax_dto.dart';

/// A factory's ETA identity and tax rates: load the factories, open
/// on the first, and keep the chosen one's profile and rates in step
/// with every save. The secret is cleared from the form after a save
/// and never read back.
class EtaSettingsCubit extends Cubit<EtaSettingsStateDto> {
  EtaSettingsCubit(this._repo, this._notice)
    : super(const EtaSettingsStateDto.loading()) {
    load();
  }

  final AdminRepository _repo;
  final NoticeCubit _notice;

  Future<void> load() async {
    emit(state.copyWith(loading: true, clearFailure: true));
    try {
      final sites = await _repo.sites();
      if (isClosed) return;
      if (sites.isEmpty) {
        emit(state.copyWith(loading: false, sites: sites, siteId: ''));
        return;
      }
      emit(state.copyWith(sites: sites, siteId: sites.first.id));
      await _loadSite(sites.first.id);
    } catch (e) {
      if (!isClosed) emit(state.copyWith(loading: false, failure: e));
    }
  }

  Future<void> selectSite(String siteId) async {
    if (siteId == state.siteId) return;
    emit(
      state.copyWith(
        siteId: siteId,
        loading: true,
        clearFailure: true,
        taxDraft: const EtaTaxDraftDto.blank(),
      ),
    );
    await _loadSite(siteId);
  }

  Future<void> _loadSite(String siteId) async {
    try {
      final (profile, taxCodes) = await (
        _repo.etaProfile(siteId),
        _repo.etaTaxCodes(siteId),
      ).wait;
      if (isClosed || state.siteId != siteId) return;
      emit(
        state.copyWith(
          loading: false,
          profile: profile,
          draft: profile.draft,
          taxCodes: taxCodes,
        ),
      );
    } catch (e) {
      if (!isClosed && state.siteId == siteId) {
        emit(state.copyWith(loading: false, failure: e));
      }
    }
  }

  void updateDraft(EtaProfileDraftDto Function(EtaProfileDraftDto) change) =>
      emit(state.copyWith(draft: change(state.draft)));

  void updateTaxDraft(EtaTaxDraftDto Function(EtaTaxDraftDto) change) =>
      emit(state.copyWith(taxDraft: change(state.taxDraft)));

  Future<void> saveProfile() async {
    if (!state.canSaveProfile) return;
    emit(state.copyWith(saving: true));
    try {
      await _repo.saveEtaProfile(state.siteId, state.draft);
      _notice.show('eta.saved');
      final profile = await _repo.etaProfile(state.siteId);
      if (!isClosed) {
        emit(
          state.copyWith(saving: false, profile: profile, draft: profile.draft),
        );
      }
    } catch (e) {
      _notice.fail(e);
      if (!isClosed) emit(state.copyWith(saving: false));
    }
  }

  Future<void> saveTaxCode() async {
    if (state.saving || state.siteId.isEmpty || !state.taxDraft.valid) return;
    emit(state.copyWith(saving: true));
    try {
      await _repo.saveEtaTaxCode(state.siteId, state.taxDraft);
      _notice.show('eta.saved');
      final taxCodes = await _repo.etaTaxCodes(state.siteId);
      if (!isClosed) {
        emit(
          state.copyWith(
            saving: false,
            taxCodes: taxCodes,
            taxDraft: const EtaTaxDraftDto.blank(),
          ),
        );
      }
    } catch (e) {
      _notice.fail(e);
      if (!isClosed) emit(state.copyWith(saving: false));
    }
  }

  Future<void> deleteTaxCode(EtaTaxCodeDto row) async {
    if (state.saving || state.siteId.isEmpty) return;
    emit(state.copyWith(saving: true));
    try {
      await _repo.deleteEtaTaxCode(state.siteId, row);
      _notice.show('eta.removed');
      final taxCodes = await _repo.etaTaxCodes(state.siteId);
      if (!isClosed) emit(state.copyWith(saving: false, taxCodes: taxCodes));
    } catch (e) {
      _notice.fail(e);
      if (!isClosed) emit(state.copyWith(saving: false));
    }
  }
}
