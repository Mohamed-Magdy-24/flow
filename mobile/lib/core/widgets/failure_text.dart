import 'package:flow_mobile/core/error/failure.dart';
import 'package:flow_mobile/core/l10n/strings.dart';

/// The sentence a person reads when a request failed. Each cause has its own text.
String failureText(Strings t, Object error) => Failure.from(error).sentence(t);
