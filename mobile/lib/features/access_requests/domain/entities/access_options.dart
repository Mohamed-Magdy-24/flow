import 'package:flow_mobile/core/utils/json.dart';

/// What the grant model offers in an access request: roles, document types, factories and capabilities.
class AccessOptions {
  const AccessOptions({required this.roles, required this.types, required this.sites, required this.capabilities});

  factory AccessOptions.fromJson(JsonMap m) => AccessOptions(
        roles: ((m['roles'] as List<dynamic>?) ?? const []).cast<String>(),
        types: m.list('types'),
        sites: m.list('sites'),
        capabilities: m.list('capabilities'),
      );

  final List<String> roles;
  final List<JsonMap> types;
  final List<JsonMap> sites;
  final List<JsonMap> capabilities;
}
