import '../../core/failure.dart';
import '../../core/l10n/strings.dart';

/// The sentence a person reads when a request failed. Each cause has its own text.
String failureText(Strings t, Object error) => t(Failure.from(error).messageKey);
