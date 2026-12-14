import 'package:intl/date_symbol_data_local.dart';

/// Loads the date and number symbols the two languages need, before the first frame.
///
/// Without this, Flutter's Material localizations cannot load for Arabic, the app silently falls
/// back to English ones, and every field on a right-to-left screen lays out broken - the sign-in
/// screen's email field grew to a hundred thousand pixels tall on the web target because of it.
/// Both languages are loaded here so a switch at runtime needs nothing further.
Future<void> prepareLocaleData() async {
  await initializeDateFormatting('en');
  await initializeDateFormatting('ar');
}
