import 'package:flow_mobile/core/utils/json.dart';

/// What the grant model offers in an access request: roles, document types, factories and capabilities.
class AccessOptions {
  const AccessOptions({
    required this.roles,
    required this.types,
    required this.sites,
    required this.capabilities,
  });

  final List<String> roles;
  final List<PayloadDto> types;
  final List<PayloadDto> sites;
  final List<PayloadDto> capabilities;
}
