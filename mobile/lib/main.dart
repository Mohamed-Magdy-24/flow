import 'package:flutter/widgets.dart';

import 'data/api_client.dart';
import 'presentation/app/flow_app.dart';

void main() => runApp(FlowApp(api: ApiClient()));
