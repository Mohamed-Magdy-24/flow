import 'package:flow_mobile/core/network/api_paths.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('paged query builders', () {
    test('archive search keeps param order and encoding', () {
      expect(ApiPaths.archiveSearch(), '/archive/items?page=1');
      expect(
        ApiPaths.archiveSearch(
          query: 'a b',
          siteId: '',
          type: 'CDV',
          dateFrom: '2026-01-01',
          mine: true,
          hasFiles: false,
          sort: 'created',
        ),
        '/archive/items?page=1&q=a+b&site_id=&type=CDV'
        '&date_from=2026-01-01&mine=1&has_files=0&sort=created',
      );
    });

    test('navision and portal papers drop empty filters', () {
      expect(
        ApiPaths.navArchivePapers('i1', 's1', query: '', from: '2026-01-01'),
        '/archive/navision/i1/s1/papers?page=1&from=2026-01-01',
      );
      expect(
        ApiPaths.portalPapers('c1', type: 'INV', to: '2026-12-31'),
        '/portal/connections/c1/papers?page=1&type=INV&to=2026-12-31',
      );
    });

    test('automation runs and integration calls keep their shapes', () {
      expect(ApiPaths.automationRuns(), '/automation/runs?limit=100');
      expect(
        ApiPaths.automationRuns(status: 'failed', workflowId: 'w 1'),
        '/automation/runs?status=failed&workflowId=w+1&limit=100',
      );
      expect(ApiPaths.integrationCalls(), '/integrations/calls?');
      expect(
        ApiPaths.integrationCalls(direction: 'out'),
        '/integrations/calls?direction=out',
      );
    });
  });
}
