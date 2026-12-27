import 'package:flow_mobile/core/l10n/strings.dart';
import 'package:flow_mobile/core/theme/theme.dart';
import 'package:flow_mobile/features/auth/presentation/cubit/login_state.dart';

/// Display-ready sign-in/sign-up form: every label key, visibility flag and
/// picker option resolved from [LoginState] before the widgets draw, so no
/// build method branches on raw state or formats anything itself.
class LoginViewDto {
  const LoginViewDto({
    required this.registering,
    required this.busy,
    required this.rememberMe,
    required this.awaitingCode,
    required this.showServer,
    required this.titleKey,
    required this.hintKey,
    required this.submitKey,
    required this.toggleKey,
    required this.errorKey,
    required this.factory,
    required this.departmentId,
    required this.factoryOptions,
    required this.departmentOptions,
  });

  factory LoginViewDto.fromState(
    LoginState state, {
    required Strings strings,
    required bool serverIsCompiled,
  }) => LoginViewDto(
    registering: state.registering,
    busy: state.busy,
    rememberMe: state.rememberMe,
    awaitingCode: state.awaitingCode,
    showServer: !state.awaitingCode && !serverIsCompiled,
    titleKey: state.awaitingCode
        ? 'twoFactorTitle'
        : state.registering
        ? 'regTitle'
        : 'title',
    hintKey: state.awaitingCode
        ? 'twoFactorHint'
        : state.registering
        ? 'regNote'
        : 'tagline',
    submitKey: state.awaitingCode
        ? 'twoFactorSubmit'
        : state.registering
        ? 'regSubmit'
        : 'signIn',
    toggleKey: state.registering ? 'haveAccount' : 'newHere',
    errorKey: state.errorKey,
    factory: state.factory,
    departmentId: state.departmentId,
    factoryOptions: {for (final f in state.factories) f: f},
    departmentOptions: {
      for (final d in state.factoryDepartments)
        d.id: d.name(arabic: strings.isAr),
    },
  );

  final bool registering;
  final bool busy;
  final bool rememberMe;
  final bool awaitingCode;
  final bool showServer;
  final String titleKey;
  final String hintKey;
  final String submitKey;
  final String toggleKey;
  final String? errorKey;
  final String? factory;
  final String? departmentId;
  final Map<String, String> factoryOptions;
  final Map<String, String> departmentOptions;

  bool get showRegisterFields => !awaitingCode && registering;
  bool get showCredentials => !awaitingCode;
  bool get showConfirm => !awaitingCode && registering;
  bool get showRememberMe => !awaitingCode && !registering;

  @override
  bool operator ==(Object other) =>
      other is LoginViewDto &&
      other.registering == registering &&
      other.busy == busy &&
      other.rememberMe == rememberMe &&
      other.awaitingCode == awaitingCode &&
      other.showServer == showServer &&
      other.titleKey == titleKey &&
      other.hintKey == hintKey &&
      other.submitKey == submitKey &&
      other.toggleKey == toggleKey &&
      other.errorKey == errorKey &&
      other.factory == factory &&
      other.departmentId == departmentId &&
      _mapEquals(other.factoryOptions, factoryOptions) &&
      _mapEquals(other.departmentOptions, departmentOptions);

  @override
  int get hashCode => Object.hash(
    registering,
    busy,
    rememberMe,
    awaitingCode,
    showServer,
    titleKey,
    hintKey,
    submitKey,
    toggleKey,
    errorKey,
    factory,
    departmentId,
    Object.hashAll(
      factoryOptions.entries.map((e) => Object.hash(e.key, e.value)),
    ),
    Object.hashAll(
      departmentOptions.entries.map((e) => Object.hash(e.key, e.value)),
    ),
  );

  static bool _mapEquals(Map<String, String> a, Map<String, String> b) =>
      a.length == b.length && a.entries.every((e) => b[e.key] == e.value);
}

/// Card padding and logo size follow the available width: tight on a small
/// phone so fields keep room, roomier on a tablet.
class LoginLayoutDto {
  const LoginLayoutDto({required this.cardPad, required this.logoSize});

  factory LoginLayoutDto.fromMetrics({
    required double width,
    required double shortestSide,
  }) => LoginLayoutDto(
    cardPad: width < 360 ? Tk.s5 : Tk.s8,
    logoSize: (shortestSide * 0.16).clamp(44.0, 72.0),
  );

  final double cardPad;
  final double logoSize;
}
