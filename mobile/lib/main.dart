import 'package:material_ui/material_ui.dart';

import 'src/api.dart';
import 'src/screens.dart';
import 'src/strings.dart';

void main() => runApp(FlowApp(api: ApiClient()));

class FlowApp extends StatefulWidget {
  const FlowApp({super.key, required this.api});
  final ApiClient api;
  @override
  State<FlowApp> createState() => _FlowAppState();
}

class _FlowAppState extends State<FlowApp> {
  String _lang = WidgetsBinding.instance.platformDispatcher.locale.languageCode == 'ar' ? 'ar' : 'en';
  bool? _signedIn;

  @override
  void initState() {
    super.initState();
    widget.api.restore().then((v) => setState(() => _signedIn = v), onError: (_) => setState(() => _signedIn = false));
  }

  void _toggle() => setState(() => _lang = _lang == 'ar' ? 'en' : 'ar');

  @override
  Widget build(BuildContext context) {
    final strings = Strings(_lang);
    return MaterialApp(
      title: strings('appName'),
      debugShowCheckedModeBanner: false,
      theme: ThemeData(useMaterial3: true, brightness: Brightness.light, colorSchemeSeed: const Color(0xFF111111)),
      builder: (context, child) => Directionality(textDirection: strings.isAr ? TextDirection.rtl : TextDirection.ltr, child: child!),
      home: _signedIn == null
          ? const Scaffold(body: Center(child: CircularProgressIndicator()))
          : _signedIn!
              ? DocumentsScreen(session: Session(widget.api, strings, _toggle, () => setState(() => _signedIn = false)))
              : LoginScreen(api: widget.api, strings: strings, onLanguage: _toggle, onSignedIn: () => setState(() => _signedIn = true)),
    );
  }
}
