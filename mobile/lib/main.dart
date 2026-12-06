import 'package:flutter/widgets.dart';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:flow_mobile/core/app/flow_app.dart';

void main() => runApp(FlowApp(api: ApiClient()));
