import 'package:flow_mobile/core/domain/payload_dto.dart';

import 'dart:convert';

import 'package:flow_mobile/core/network/api_client.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

class MemoryStore implements TokenStore {
  final Map<String, String> m = {};
  @override
  Future<String?> read(String key) async => m[key];
  @override
  Future<void> write(String key, String value) async => m[key] = value;
  @override
  Future<void> delete(String key) async => m.remove(key);
}

PayloadDto _doc({required bool privileged}) => PayloadDto({
  'id': 'd1',
  'number': 'CDV-F1-2026-00002',
  'summary': 'Workshop materials',
  'amount': '12500.00',
  'currency': 'EGP',
  'status': 'IN_REVIEW',
  'currentStep': 3,
  'version': 4,
  'creatorName': 'Hana Employee',
  'workflowSteps': [1, 2, 3],
  'where': privileged
      ? {
          'step': 3,
          'holders': [
            {'name': 'Adel Accounts Admin'},
          ],
        }
      : null,
  'actions': {'approve': privileged},
});

/// Fake server. [privileged] mimics an account with tracking.view and an approvable document.
Future<(ApiClient, List<String>)> fakeServerClient({
  required bool privileged,
}) async {
  final calls = <String>[];
  final mock = MockClient((req) async {
    calls.add('${req.method} ${req.url.path}');
    final p = req.url.path.replaceFirst('/api/v1', '');
    PayloadDto? body;
    if (p == '/auth/login') {
      return http.Response(
        jsonEncode({'accessToken': 't', 'expiresIn': 900}),
        200,
        headers: {'set-cookie': 'flow_rt=r1; Path=/'},
      );
    }
    if (p == '/documents') {
      body = PayloadDto({
        'items': [_doc(privileged: privileged)],
        'total': 1,
      });
    }
    if (p == '/documents/d1') body = _doc(privileged: privileged);
    if (p == '/me') {
      body = PayloadDto({
        'fullName': 'Test User',
        'roles': privileged
            ? ['standard_user', 'dept_manager']
            : ['standard_user'],
        'sites': [
          {
            'id': 's1',
            'nameEn': 'Factory 1',
            'nameAr': 'F1',
            'isDefault': true,
          },
        ],
        'effective': {
          'tracking': privileged,
          'trackingPaper': privileged,
          'archive': privileged,
          'viewAudit': privileged,
          'manageDelegations': privileged,
          'archiveUpload': privileged,
          'archiveManage': privileged,
          'archiveDelete': privileged,
          'manageAccess': privileged,
          'manageUserRoles': privileged,
          'manageSites': privileged,
          'manageDocuments': privileged,
        },
        'catalog': {
          'roles': [
            'standard_user',
            'dept_manager',
            'factory_manager',
            'accounts_admin',
          ],
          'capabilities': [
            {
              'key': 'archive.upload',
              'area': 'archive',
              'roles': ['accounts_admin'],
              'everyone': false,
              'enforced': true,
            },
            {
              'key': 'communication.dm',
              'area': 'communication',
              'roles': [],
              'everyone': true,
              'enforced': true,
            },
            {
              'key': 'reports.export',
              'area': 'reports',
              'roles': [],
              'everyone': false,
              'enforced': false,
            },
          ],
        },
      });
    }
    if (p == '/dm/conversations' && req.method == 'GET') {
      body = PayloadDto({
        'items': [
          {
            'id': 'c1',
            'peer_name': 'Adel Accounts Admin',
            'last_body': 'Please relay the paper',
            'document_number': 'CDV-F1-2026-00002',
            'unread': 2,
          },
        ],
        'unreadTotal': 2,
      });
    }
    if (p == '/dm/conversations/c1/messages' && req.method == 'GET') {
      body = PayloadDto({
        'items': [
          {'id': 'm1', 'sender_id': 'other', 'body': 'Please relay the paper'},
        ],
      });
    }
    if (p == '/dm/conversations/c1/messages' && req.method == 'POST') {
      return http.Response(jsonEncode({'id': 'm2', 'body': 'On it'}), 201);
    }
    if (p == '/dm/conversations/c1/read') return http.Response('', 204);
    if (p == '/dm/contacts') {
      body = PayloadDto({
        'items': [
          {
            'id': 'u9',
            'full_name': 'Sami Supervisor',
            'roles': ['accounts_supervisor'],
          },
        ],
      });
    }
    if (p == '/dm/conversations' && req.method == 'POST') {
      return http.Response(jsonEncode({'id': 'c1', 'reused': true}), 201);
    }
    if (p == '/document-types') {
      body = privileged
          ? PayloadDto({
              'items': [
                {
                  'id': 't1',
                  'code': 'PCV',
                  'nameEn': 'Petty Cash Voucher',
                  'nameAr': 'PCV',
                  'formSchema': {
                    'amountRequired': true,
                    'fields': [
                      {
                        'key': 'payee',
                        'type': 'text',
                        'required': true,
                        'labelKey': 'forms.pcv.payee',
                        'labelEn': 'Payee',
                        'labelAr': 'Payee',
                      },
                    ],
                  },
                },
              ],
            })
          : PayloadDto({'items': []});
    }
    if (p == '/documents' && req.method == 'POST') {
      return http.Response(jsonEncode({'id': 'd9', 'version': 1}), 201);
    }
    if (p == '/documents/d9/submit') return http.Response('', 204);
    if (p == '/inbox') {
      body = PayloadDto({
        'items': [_doc(privileged: privileged)],
        'total': 1,
      });
    }
    if (p == '/notifications') {
      body = PayloadDto({
        'items': [
          {
            'id': 'n1',
            'event': 'approved',
            'payload': {'typeCode': 'CDV'},
            'documentId': 'd1',
            'readAt': null,
          },
        ],
        'total': 1,
        'unread': 1,
      });
    }
    if (p == '/notifications/n1/read' || p == '/notifications/read-all') {
      return http.Response('', 204);
    }
    if (p == '/notification-prefs' && req.method == 'GET') {
      body = PayloadDto({
        'muted': ['paid'],
      });
    }
    if (p == '/notification-prefs' && req.method == 'PUT') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/me' && req.method == 'PATCH') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/me/sessions') {
      body = PayloadDto({
        'items': [
          {
            'id': 'x1',
            'current': true,
            'startedAt': '2026-12-01T10:00:00Z',
            'lastActiveAt': '2026-12-05T10:00:00Z',
          },
          {
            'id': 'x2',
            'current': false,
            'startedAt': '2026-12-02T10:00:00Z',
            'lastActiveAt': '2026-12-03T10:00:00Z',
          },
        ],
      });
    }
    if (p == '/me/sessions/x2' && req.method == 'DELETE') {
      return http.Response('', 204);
    }
    if (p == '/archive/items') {
      body = privileged
          ? PayloadDto({
              'items': [
                {
                  'id': 'a1',
                  'title': 'Legacy contract 2019',
                  'typeCode': 'CONTRACT',
                  'docDate': '2019-05-01',
                  'siteCode': 'F1',
                  'referenceNo': 'REF-7',
                  'fileCount': 2,
                },
              ],
            })
          : null;
    }
    if (p == '/archive/items/a1') {
      body = PayloadDto({
        'item': {
          'id': 'a1',
          'title': 'Legacy contract 2019',
          'typeCode': 'CONTRACT',
          'docDate': '2019-05-01',
          'siteCode': 'F1',
          'referenceNo': 'REF-7',
          'notes': 'Signed copy',
        },
        'files': [
          {'id': 'f1', 'fileName': 'contract.pdf', 'byteSize': 2048},
        ],
        'links': [
          {
            'documentId': 'd1',
            'number': 'CDV-F1-2026-00002',
            'summary': 'Linked voucher',
          },
        ],
      });
    }
    if (p == '/audit-log') {
      body = privileged
          ? PayloadDto({
              'items': [
                {
                  'seq': 1,
                  'actorName': 'Audit Anna',
                  'entity': 'document',
                  'action': 'approve',
                  'at': '2026-12-01T10:00:00Z',
                  'documentNumber': 'CDV-F1-2026-00002',
                },
              ],
              'total': 1,
              'page': 1,
              'pageSize': 25,
            })
          : null;
    }
    if (p == '/delegations' && req.method == 'GET') {
      body = PayloadDto({
        'items': [
          {
            'id': 'g1',
            'delegatorId': 'me1',
            'delegatorName': 'Test User',
            'delegateId': 'u9',
            'delegateName': 'Sami Supervisor',
            'startsAt': '2026-12-01T10:00:00Z',
            'endsAt': '2099-01-01T10:00:00Z',
          },
        ],
      });
    }
    if (p == '/delegations/g1' && req.method == 'DELETE') {
      return http.Response('', 204);
    }
    if (p == '/archive/items' && req.method == 'POST') {
      calls.add('BODY ${req.body}');
      return http.Response(jsonEncode({'id': 'a2'}), 201);
    }
    if (p == '/archive/items/a1/links' && req.method == 'POST') {
      calls.add('BODY ${req.body}');
      return http.Response(jsonEncode({'links': []}), 201);
    }
    if (p == '/archive/items/a1/links/d1' && req.method == 'DELETE') {
      return http.Response('', 204);
    }
    if (p == '/archive/items/a1' && req.method == 'DELETE') {
      return http.Response('', 204);
    }
    if (p == '/archive/policy' && req.method == 'GET') {
      body = PayloadDto({'autoArchiveDays': 30});
    }
    if (p == '/archive/policy' && req.method == 'PUT') {
      calls.add('BODY ${req.body}');
      return http.Response(jsonEncode({'autoArchiveDays': 45}), 200);
    }
    if (p == '/archive/files/f1/download') {
      return http.Response.bytes([1, 2, 3], 200);
    }
    if (p == '/access/users') {
      body = PayloadDto({
        'items': [
          {
            'id': 'u5',
            'publicId': 'FL-9',
            'fullName': 'New Nadia',
            'email': 'nadia@example.com',
            'roleCodes': ['standard_user'],
            'siteIds': [],
            'typeCodes': [],
            'departmentId': null,
          },
        ],
      });
    }
    if (p == '/access/options') {
      body = PayloadDto({
        'types': [
          {'code': 'CDV', 'nameEn': 'Cash Voucher', 'nameAr': 'CDV'},
        ],
        'sites': [
          {'id': 's1', 'code': 'F1', 'nameEn': 'Factory 1', 'nameAr': 'F1'},
        ],
        'departments': [
          {
            'id': 'dp1',
            'siteId': 's1',
            'nameEn': 'Workshop',
            'nameAr': 'Workshop',
          },
        ],
      });
    }
    if (p == '/access/users/u5' && req.method == 'PUT') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/users' && req.method == 'GET') {
      body = PayloadDto({
        'items': [
          {
            'id': 'u5',
            'fullName': 'New Nadia',
            'email': 'nadia@example.com',
            'siteIds': [],
            'roleCodes': ['standard_user'],
            'departmentId': null,
          },
        ],
      });
    }
    if (p == '/users' && req.method == 'POST') {
      calls.add('BODY ${req.body}');
      return http.Response(jsonEncode({'id': 'u6'}), 201);
    }
    if (p == '/users/u5/roles' && req.method == 'PUT') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/users/u5/sites' && req.method == 'PUT') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/access/users/u5/status' && req.method == 'PATCH') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/access/users/u5/password-reset' && req.method == 'POST') {
      return http.Response(jsonEncode({'temporaryPassword': 'Tmp-12345'}), 200);
    }
    if (p == '/access/users/u5/sessions' && req.method == 'DELETE') {
      return http.Response('', 204);
    }
    if (p == '/access/users/u5/read-only' && req.method == 'PUT') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/sites') {
      body = PayloadDto({
        'items': [
          {
            'id': 's1',
            'code': 'F1',
            'nameEn': 'Factory 1',
            'nameAr': 'F1',
            'address': 'Industrial zone',
            'active': true,
          },
        ],
      });
    }
    if (p == '/sites' && req.method == 'POST') {
      calls.add('BODY ${req.body}');
      return http.Response(jsonEncode({'id': 's2'}), 201);
    }
    if (p == '/sites/s1' && req.method == 'PATCH') {
      calls.add('BODY ${req.body}');
      return http.Response(jsonEncode({'id': 's1'}), 200);
    }
    if (p == '/admin/document-types' && req.method == 'POST') {
      calls.add('BODY ${req.body}');
      return http.Response(jsonEncode({'id': 't9'}), 201);
    }
    if (p == '/admin/document-types/t1' && req.method == 'PUT') {
      calls.add('BODY ${req.body}');
      return http.Response(jsonEncode({'id': 't1'}), 200);
    }
    if (p == '/admin/document-types') {
      body = PayloadDto({
        'items': [
          {
            'id': 't1',
            'code': 'CDV',
            'nameEn': 'Cash Voucher',
            'nameAr': 'CDV',
            'enabled': true,
            'creatorRoles': ['standard_user'],
            'terminalState': 'APPROVED',
            'minAttachments': 1,
            'steps': [
              {'roleCode': 'dept_manager', 'actionKind': 'approve'},
            ],
            'formSchema': {
              'amountRequired': true,
              'fields': [
                {
                  'key': 'payee',
                  'type': 'text',
                  'required': true,
                  'labelKey': 'forms.cdv.payee',
                  'labelEn': 'Payee',
                  'labelAr': 'Payee',
                },
              ],
            },
            'inFlight': 3,
          },
        ],
      });
    }
    if (p == '/access/users/u5/capabilities' && req.method == 'GET') {
      body = PayloadDto({
        'overrides': [
          {'key': 'archive.upload', 'effect': 'allow'},
        ],
      });
    }
    if (p == '/access/users/u5/capabilities' && req.method == 'PUT') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/tracking/stuck') {
      return privileged
          ? http.Response(
              jsonEncode({
                'items': [
                  {
                    'id': 'd1',
                    'number': 'CDV-F1-2026-00002',
                    'typeCode': 'CDV',
                    'summary': 'Stuck voucher',
                    'siteCode': 'F1',
                    'step': 2,
                    'roleCode': 'dept_manager',
                    'hours': 50,
                  },
                ],
              }),
              200,
            )
          : http.Response('{}', 403);
    }
    if (p == '/tracking/workload') {
      return privileged
          ? http.Response(
              jsonEncode({
                'holders': [
                  {
                    'userId': 'u1',
                    'name': 'Holder Hana',
                    'count': 3,
                    'oldestHours': 30,
                    'oldestDocumentId': 'd1',
                    'oldestNumber': 'CDV-F1-2026-00002',
                  },
                ],
              }),
              200,
            )
          : http.Response('{}', 403);
    }
    if (p == '/tracking/documents/d1/paper' && req.method == 'GET') {
      return privileged
          ? http.Response(
              jsonEncode({
                'holder': 'Accounts manager',
                'location': 'Cabinet 2',
              }),
              200,
            )
          : http.Response('{}', 403);
    }
    if (p == '/tracking/documents/d1/paper' && req.method == 'PUT') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/access-requests/options') {
      body = PayloadDto({
        'roles': [
          'accounts_supervisor',
          'auditor',
          'dept_manager',
          'factory_manager',
          'accounts_admin',
          'finance_manager',
        ],
        'types': [
          {'code': 'CDV', 'nameEn': 'Cash Voucher', 'nameAr': 'CDV'},
          {'code': 'PCV', 'nameEn': 'Petty Cash Voucher', 'nameAr': 'PCV'},
        ],
        'sites': [
          {'id': 's1', 'code': 'F1', 'nameEn': 'Factory 1', 'nameAr': 'F1'},
          {'id': 's2', 'code': 'F2', 'nameEn': 'Factory 2', 'nameAr': 'F2'},
        ],
        'caps': [
          {
            'key': 'archive.upload',
            'name': 'archive.upload',
            'area': 'archive',
            'roles': ['accounts_admin'],
          },
          {
            'key': 'reports.dashboards',
            'name': 'Open dashboards',
            'area': 'reports',
            'roles': [],
          },
        ],
      });
    }
    if (p == '/access-requests/mine') body = PayloadDto({'items': []});
    if (p == '/access-requests' && req.method == 'GET') {
      body = privileged
          ? PayloadDto({
              'items': [
                {
                  'id': 'r1',
                  'status': 'pending',
                  'reason': 'I need factory 2 access for month end',
                  'createdAt': '2026-12-05T10:00:00Z',
                  'requester': {
                    'id': 'u1',
                    'email': 'hana@flow.test',
                    'fullName': 'Hana Employee',
                    'publicId': 'FLOW-0001',
                    'jobTitle': 'Accountant',
                    'hasAvatar': false,
                    'siteIds': ['s1'],
                    'siteCodes': ['F1'],
                    'departmentNameEn': 'Finance',
                    'roleCodes': ['standard_user'],
                    'typeCodes': ['CDV'],
                  },
                  'roleCodes': ['dept_manager'],
                  'typeCodes': [],
                  'siteIds': ['s2'],
                  'capabilityKeys': [],
                },
              ],
              'pending': 1,
            })
          : PayloadDto({'items': [], 'pending': 0});
    }
    if (p == '/access-requests' && req.method == 'POST') {
      calls.add('BODY ${req.body}');
      return http.Response(jsonEncode({'id': 'r9', 'status': 'pending'}), 201);
    }
    if (p == '/access-requests/r1/approve') {
      calls.add('BODY ${req.body}');
      return http.Response('', 204);
    }
    if (p == '/tracking/documents/d1/trail') {
      return privileged
          ? http.Response(
              jsonEncode({
                'events': [
                  {'kind': 'arrived', 'step': 3},
                ],
              }),
              200,
            )
          : http.Response('{}', 403);
    }
    return body == null
        ? http.Response('{}', 404)
        : http.Response(jsonEncode(body), 200);
  });
  final api = ApiClient(client: mock, storage: MemoryStore());
  api.baseUrl = 'https://flow.test';
  await api.login('https://flow.test', 'a@b.c', 'x');
  return (api, calls);
}
