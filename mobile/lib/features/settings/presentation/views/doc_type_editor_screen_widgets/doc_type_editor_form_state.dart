part of '../doc_type_editor_screen.dart';

class _DocTypeEditorFormState extends State<_DocTypeEditorForm> {
  static const _fieldTypes = ['text', 'longtext', 'number', 'date', 'select'];

  int _inFlight = 0;
  List<String> _roles = const [];

  final _code = TextEditingController();
  final _nameEn = TextEditingController();
  final _nameAr = TextEditingController();
  bool _enabled = true,
      _amountRequired = false,
      _requiresSignature = false,
      _allowSelfPayment = false;
  List<String> _approvalFields = const ['amount', 'currency', 'summary'];
  List<dynamic> _statuses = const [];
  List<dynamic> _signaturePlacements = const [];
  List<Map<String, dynamic>> _slots = [];
  List<Map<String, dynamic>> _people = [];
  int _minAttachments = 0;
  final _minAttachmentsCtl = TextEditingController();
  String _terminal = 'APPROVED';
  final Set<String> _creatorRoles = {'standard_user'};
  List<Map<String, dynamic>> _steps = [
    {
      'roleCode': 'dept_manager',
      'actionKind': 'approve',
      'returnTo': 'creator',
      'requiresSignature': false,
    },
  ];
  List<_F> _fields = [];
  bool _saving = false;
  bool _templateBusy = false;
  List<Map<String, dynamic>> _templateFields = const [];
  bool _templateOcr = false;

  static String _resolver(String role) => role == 'dept_manager'
      ? 'creator_department_manager'
      : role == 'factory_manager'
      ? 'creator_factory_manager'
      : 'fixed_role';

  @override
  Widget build(BuildContext context) =>
      BlocConsumer<DocTypeEditorCubit, ResourceState<DocTypeEditorData>>(
        listenWhen: (a, b) =>
            b is ResourceLoaded<DocTypeEditorData> &&
            a is! ResourceLoaded<DocTypeEditorData>,
        listener: (context, state) => setState(
          () => _apply((state as ResourceLoaded<DocTypeEditorData>).data),
        ),
        builder: (context, state) => _page(context, state),
      );

  void _updateState(VoidCallback fn) => setState(fn);
  bool get _isMounted => mounted;
}
