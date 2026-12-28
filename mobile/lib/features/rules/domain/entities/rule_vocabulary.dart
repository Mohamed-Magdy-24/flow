/// The rules builder vocabulary, mirroring the web rules screen and the
/// server's closed sets: who a rule is about, what it covers, its effect.
enum RuleSubjectKind {
  person,
  role,
  department,
  factory,
  everyone,
  unknown;

  String get wire => name;
  String get labelKey => 'rules.subject.$name';

  static RuleSubjectKind parse(String wire) => values.firstWhere(
    (kind) => kind.name == wire,
    orElse: () => RuleSubjectKind.unknown,
  );

  /// The kinds the builder offers, in the web screen's order.
  static const offered = [person, role, department, factory, everyone];
}

enum RuleResourceKind {
  global,
  factory,
  ownFactories,
  department,
  ownDepartment,
  documentType,
  step,
  paper,
  field,
  route,
  report,
  screen,
  unknown;

  String get wire => name;
  String get labelKey => 'rules.resource.$name';

  static RuleResourceKind parse(String wire) => values.firstWhere(
    (kind) => kind.name == wire,
    orElse: () => RuleResourceKind.unknown,
  );

  /// The kinds the builder offers, in the web screen's order. The server
  /// also knows report/screen; the web builder does not offer them.
  static const offered = [
    global,
    factory,
    ownFactories,
    department,
    ownDepartment,
    documentType,
    step,
    paper,
    field,
    route,
  ];
}

enum RuleEffect {
  allow,
  deny,
  unknown;

  String get wire => name;
  String get labelKey => 'rules.effect.$name';

  static RuleEffect parse(String wire) => values.firstWhere(
    (effect) => effect.name == wire,
    orElse: () => RuleEffect.unknown,
  );
}

enum RuleOrigin {
  manual,
  generated,
  unknown;

  String get labelKey => 'rules.origin.$name';

  static RuleOrigin parse(String wire) => values.firstWhere(
    (origin) => origin.name == wire,
    orElse: () => RuleOrigin.unknown,
  );
}

/// The closed vocabularies the builder picks from, as on the web.
abstract final class RuleVocabulary {
  static const roleCodes = [
    'standard_user',
    'dept_manager',
    'factory_manager',
    'accounts_admin',
    'accountant',
    'accounts_supervisor',
    'accounts_manager',
    'finance_manager',
    'treasury_manager',
    'treasury_officer',
    'cfo',
    'gm',
    'purchasing_manager',
    'purchasing_officer',
    'system_admin',
    'administrator',
  ];

  static const facts = [
    'paper.amount',
    'paper.type',
    'paper.department',
    'paper.factory',
    'paper.status',
    'paper.creator',
    'paper.step',
    'person.role',
    'person.department',
    'person.factory',
    'now',
  ];

  static const ops = [
    'eq',
    'neq',
    'lt',
    'lte',
    'gt',
    'gte',
    'in',
    'notIn',
    'isNull',
    'notNull',
  ];
}
