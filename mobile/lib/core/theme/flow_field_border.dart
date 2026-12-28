import 'package:material_ui/material_ui.dart';

import 'package:flow_mobile/core/theme/tokens.dart';

/// A field's border in one colour and weight, at the field radius.
OutlineInputBorder flowFieldBorder(Color color, [double width = 1]) =>
    OutlineInputBorder(
      borderRadius: BorderRadius.circular(Tk.rMd),
      borderSide: BorderSide(color: color, width: width),
    );
