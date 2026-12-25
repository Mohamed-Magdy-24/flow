part of '../factories_screen.dart';

class _FactorySheet extends StatefulWidget {
  const _FactorySheet({this.site, required this.cubit});
  final Map<String, dynamic>? site;
  final FactoriesCubit cubit;
  @override
  State<_FactorySheet> createState() => _FactorySheetState();
}
