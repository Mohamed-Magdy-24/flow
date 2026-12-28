import 'package:flow_mobile/features/settings/domain/settings_payload.dart';
import 'package:flow_mobile/features/settings/presentation/dtos/eta_profile_draft_dto.dart';

export 'package:flow_mobile/features/settings/presentation/dtos/eta_profile_draft_dto.dart';

/// Which ETA environment a factory's invoices go to.
enum EtaEnvironment {
  preproduction('eta.preproduction'),
  production('eta.production');

  const EtaEnvironment(this.labelKey);
  final String labelKey;

  static EtaEnvironment fromWire(String? wire) =>
      wire == production.name ? production : preproduction;
}

/// A factory's ETA identity as `GET /eta/profile` answers it. The
/// client secret is never in the answer, only whether one is stored.
class EtaProfileDto {
  const EtaProfileDto({
    required this.configured,
    required this.hasClientSecret,
    required this.draft,
  });

  factory EtaProfileDto.fromPayload(SettingsPayload payload) {
    final address = payload.dto('address');
    String field(String key) => payload.stringOr(key);
    String addressField(String key) => address.stringOr(key);
    final configured = payload.boolean('configured');
    return EtaProfileDto(
      configured: configured,
      hasClientSecret: payload.boolean('hasClientSecret'),
      draft: configured
          ? EtaProfileDraftDto(
              rin: field('rin'),
              name: field('name'),
              activityCode: field('activityCode'),
              branchId: field('branchId').isEmpty ? '0' : field('branchId'),
              serialPrefix: field('serialPrefix'),
              governate: addressField('governate'),
              regionCity: addressField('regionCity'),
              street: addressField('street'),
              buildingNumber: addressField('buildingNumber'),
              postalCode: addressField('postalCode'),
              floor: addressField('floor'),
              room: addressField('room'),
              landmark: addressField('landmark'),
              additionalInformation: addressField('additionalInformation'),
              environment: EtaEnvironment.fromWire(field('environment')),
              clientId: field('clientId'),
              clientSecret: '',
              verificationUrlTemplate: field('verificationUrlTemplate'),
            )
          : const EtaProfileDraftDto.blank(),
    );
  }

  final bool configured;
  final bool hasClientSecret;
  final EtaProfileDraftDto draft;
}
