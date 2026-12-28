import 'package:flow_mobile/features/settings/presentation/dtos/eta_settings_dto.dart';

/// The identity form being edited. Saving sends the secret only when
/// it was retyped; an empty secret field leaves the stored one, and
/// clearing the client id clears both (the server's rule, mirrored
/// by [valid] so the refusal is not a surprise).
class EtaProfileDraftDto {
  const EtaProfileDraftDto({
    required this.rin,
    required this.name,
    required this.activityCode,
    required this.branchId,
    required this.serialPrefix,
    required this.governate,
    required this.regionCity,
    required this.street,
    required this.buildingNumber,
    required this.postalCode,
    required this.floor,
    required this.room,
    required this.landmark,
    required this.additionalInformation,
    required this.environment,
    required this.clientId,
    required this.clientSecret,
    required this.verificationUrlTemplate,
  });

  const EtaProfileDraftDto.blank()
    : rin = '',
      name = '',
      activityCode = '',
      branchId = '0',
      serialPrefix = '',
      governate = '',
      regionCity = '',
      street = '',
      buildingNumber = '',
      postalCode = '',
      floor = '',
      room = '',
      landmark = '',
      additionalInformation = '',
      environment = EtaEnvironment.preproduction,
      clientId = '',
      clientSecret = '',
      verificationUrlTemplate = '';

  final String rin;
  final String name;
  final String activityCode;
  final String branchId;
  final String serialPrefix;
  final String governate;
  final String regionCity;
  final String street;
  final String buildingNumber;
  final String postalCode;
  final String floor;
  final String room;
  final String landmark;
  final String additionalInformation;
  final EtaEnvironment environment;
  final String clientId;
  final String clientSecret;
  final String verificationUrlTemplate;

  static final _rinPattern = RegExp(r'^[0-9]{9}$');
  static final _activityPattern = RegExp(r'^[0-9]{4}$');

  /// The required identity, in the server's own terms. A stored
  /// secret pairs with the client id already on file, so retyping
  /// neither is valid; a fresh secret needs its id beside it.
  bool valid({required bool hasClientSecret}) =>
      _rinPattern.hasMatch(rin.trim()) &&
      name.trim().isNotEmpty &&
      _activityPattern.hasMatch(activityCode.trim()) &&
      branchId.trim().isNotEmpty &&
      governate.trim().isNotEmpty &&
      regionCity.trim().isNotEmpty &&
      street.trim().isNotEmpty &&
      buildingNumber.trim().isNotEmpty &&
      (clientSecret.isEmpty || clientId.trim().isNotEmpty) &&
      (hasClientSecret || clientId.trim().isEmpty || clientSecret.isNotEmpty);

  EtaProfileDraftDto copyWith({
    String? rin,
    String? name,
    String? activityCode,
    String? branchId,
    String? serialPrefix,
    String? governate,
    String? regionCity,
    String? street,
    String? buildingNumber,
    String? postalCode,
    String? floor,
    String? room,
    String? landmark,
    String? additionalInformation,
    EtaEnvironment? environment,
    String? clientId,
    String? clientSecret,
    String? verificationUrlTemplate,
  }) => EtaProfileDraftDto(
    rin: rin ?? this.rin,
    name: name ?? this.name,
    activityCode: activityCode ?? this.activityCode,
    branchId: branchId ?? this.branchId,
    serialPrefix: serialPrefix ?? this.serialPrefix,
    governate: governate ?? this.governate,
    regionCity: regionCity ?? this.regionCity,
    street: street ?? this.street,
    buildingNumber: buildingNumber ?? this.buildingNumber,
    postalCode: postalCode ?? this.postalCode,
    floor: floor ?? this.floor,
    room: room ?? this.room,
    landmark: landmark ?? this.landmark,
    additionalInformation: additionalInformation ?? this.additionalInformation,
    environment: environment ?? this.environment,
    clientId: clientId ?? this.clientId,
    clientSecret: clientSecret ?? this.clientSecret,
    verificationUrlTemplate:
        verificationUrlTemplate ?? this.verificationUrlTemplate,
  );

  static String? _blank(String value) =>
      value.trim().isEmpty ? null : value.trim();

  Object get payload => {
    'rin': rin.trim(),
    'name': name.trim(),
    'activityCode': activityCode.trim(),
    'branchId': branchId.trim(),
    'serialPrefix': _blank(serialPrefix),
    'address': {
      'country': 'EG',
      'governate': governate.trim(),
      'regionCity': regionCity.trim(),
      'street': street.trim(),
      'buildingNumber': buildingNumber.trim(),
      'postalCode': _blank(postalCode),
      'floor': _blank(floor),
      'room': _blank(room),
      'landmark': _blank(landmark),
      'additionalInformation': _blank(additionalInformation),
    },
    'environment': environment.name,
    'clientId': _blank(clientId),
    if (clientSecret.isNotEmpty) 'clientSecret': clientSecret,
    'verificationUrlTemplate': _blank(verificationUrlTemplate),
  };
}
