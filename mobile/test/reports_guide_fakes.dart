import 'package:flow_mobile/core/domain/payload_dto.dart';
import 'package:flow_mobile/features/productivity/domain/repositories/productivity_repository.dart';
import 'package:flow_mobile/features/productivity/productivity_tools.dart';
import 'package:flow_mobile/features/productivity/reports_dtos.dart';
import 'package:flow_mobile/features/productivity/whatsapp_deliveries.dart';
import 'package:flow_mobile/features/settings/domain/entities/me_account.dart';
import 'package:flow_mobile/features/settings/domain/repositories/profile_repository.dart';

MeAccount reportsTestMe([Map<String, Object?> effective = const {}]) =>
    MeAccount.fromPayload(
      PayloadDto({
        'id': 'u1',
        'fullName': 'Test User',
        'roles': ['standard_user'],
        'effective': PayloadDto(effective),
      }),
    );

/// The same account with [usable] integration connections it can already
/// use, in the `/me` shape the server sends (`integrations.usable`).
MeAccount reportsTestMeWithUsableIntegrations(int usable) =>
    MeAccount.fromPayload(
      PayloadDto.fromDynamic({
        'id': 'u1',
        'fullName': 'Test User',
        'roles': ['standard_user'],
        'effective': <String, Object?>{},
        'integrations': {'usable': usable},
      }),
    );

const portedGuideTopics = [
  'allDocuments',
  'configTransfer',
  'csvImport',
  'cycles',
  'dashboards',
  'departments',
  'eInvoicing',
  'guide',
  'home',
  'monitoring',
  'myActivity',
  'newDocument',
  'notificationPrefs',
  'paperPermissions',
  'paperTools',
  'roles',
  'rules',
  'whatsapp',
];

class FakeProductivityRepository implements ProductivityRepository {
  bool refuseDownloads = false;
  final List<String> downloads = [];

  @override
  Future<SetupAssistantView> setupAssistant() async =>
      SetupAssistantView.fromDto(
        PayloadDto.fromDynamic({
          'percentComplete': 40,
          'ready': false,
          'nextStepKey': 'users',
          'steps': [
            {
              'key': 'site',
              'titleEn': 'Add a location',
              'titleAr': 'أضف موقعًا',
              'path': '/settings/locations',
              'done': true,
              'required': true,
              'count': 1,
            },
            {
              'key': 'users',
              'titleEn': 'Invite people and give roles',
              'titleAr': 'ادعُ الأشخاص وحدد الأدوار',
              'path': '/settings/users',
              'done': false,
              'required': true,
              'count': 1,
            },
            {
              'key': 'first_paper',
              'titleEn': 'Raise the first paper',
              'titleAr': 'أنشئ أول ورقة',
              'path': '/documents/new',
              'done': false,
              'required': false,
              'count': 0,
            },
            {'noKey': true},
          ],
        }),
      );

  @override
  Future<List<int>> downloadReport(ReportKind kind, ReportFormat format) async {
    if (refuseDownloads) throw Exception('forbidden');
    downloads.add(kind.path(format));
    return [1, 2, 3];
  }

  @override
  Future<bool> whatsAppConfigured() async => false;
  @override
  Future<bool> sendWhatsApp({
    required String phone,
    required String message,
    List<String> parameters = const [],
  }) async => false;
  @override
  Future<List<WhatsAppDelivery>> whatsAppDeliveries() async => const [];
  @override
  Future<EmailPaperResult> createPaperFromEmail(String rawEmail) async =>
      const EmailPaperResult(
        replayed: false,
        storedAttachments: 0,
        refusedAttachments: 0,
      );
  @override
  Future<ImapStatus> imapStatus() async => throw UnimplementedError();
  @override
  Future<DemoDataResult> demoDataStatus() async =>
      const DemoDataResult(demoDrafts: 0);
  @override
  Future<DemoDataResult> demoDataAction(
    String action, {
    required int knownDrafts,
  }) async => const DemoDataResult(demoDrafts: 0);
}

class FakeProfileRepository implements ProfileRepository {
  @override
  Future<MeAccount> me() async => reportsTestMe();
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}
