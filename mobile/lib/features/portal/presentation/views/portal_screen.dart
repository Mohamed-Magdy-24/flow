/// The Portal: sign in with a Tax Portal user, read that company's papers,
/// and control a paper — accept, reject or cancel — from inside Flow through
/// that same sign-in. The password is sealed on the server; opening a paper
/// downloads its PDF through Flow, audit-logged. Until the first live
/// sign-in the screen says it is built against a stand-in portal.
library;

export 'portal_screen_widgets/portal_screen.dart';
