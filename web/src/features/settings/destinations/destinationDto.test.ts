import { describe, expect, it } from 'vitest';
import {
  DestinationPurpose,
  DestinationStatus,
  destinationCanCall,
  destinationRefFromPayload,
  governingDestination,
  outboundDestinationFromPayload,
  type OutboundDestinationDto,
} from './destinationDto';

function destination(overrides: Partial<OutboundDestinationDto>): OutboundDestinationDto {
  return {
    id: 'd1',
    label: 'http://nav:7048/DynamicsNAV/OData',
    scheme: 'http',
    host: 'nav',
    port: 7048,
    basePath: '/DynamicsNAV/OData',
    allowPrivate: true,
    purpose: DestinationPurpose.ODataSource,
    note: null,
    requestedByName: 'Magdy',
    createdAt: '2026-12-27T00:00:00Z',
    status: DestinationStatus.Pending,
    ...overrides,
  };
}

describe('outboundDestinationFromPayload', () => {
  it('reads a registry row', () => {
    const row = outboundDestinationFromPayload({
      id: 'd1',
      label: 'https://example.com/api',
      scheme: 'https',
      host: 'example.com',
      port: 443,
      basePath: '/api',
      allowPrivate: false,
      purpose: 'integration_endpoint',
      note: null,
      requestedByName: null,
      createdAt: '2026-12-27T00:00:00Z',
      status: DestinationStatus.Approved,
    });
    expect(row?.status).toBe(DestinationStatus.Approved);
    expect(row?.purpose).toBe(DestinationPurpose.IntegrationEndpoint);
  });

  it('refuses a row whose status it cannot judge', () => {
    const unknown: { [key: string]: unknown } = { id: 'd1', label: 'x', host: 'h' };
    unknown.status = 'maybe';
    expect(outboundDestinationFromPayload(unknown)).toBeNull();
    expect(outboundDestinationFromPayload(null)).toBeNull();
  });
});

describe('destinationRefFromPayload', () => {
  it('reads the save answer and refuses anything else', () => {
    expect(destinationRefFromPayload({ id: 'd1', status: DestinationStatus.Pending })).toEqual({
      id: 'd1',
      status: DestinationStatus.Pending,
    });
    expect(destinationRefFromPayload({ id: 'd1' })).toBeNull();
    expect(destinationRefFromPayload(null)).toBeNull();
  });
});

describe('destinationCanCall', () => {
  it('only approved may be called', () => {
    expect(destinationCanCall(DestinationStatus.Approved)).toBe(true);
    expect(destinationCanCall(DestinationStatus.Pending)).toBe(false);
    expect(destinationCanCall(DestinationStatus.Revoked)).toBe(false);
    expect(destinationCanCall(undefined)).toBe(false);
  });
});

describe('governingDestination', () => {
  it('longest containing base path wins, so a revoked narrow row governs', () => {
    const wide = destination({ id: 'wide', basePath: '/DynamicsNAV', status: DestinationStatus.Approved });
    const narrow = destination({ id: 'narrow', status: DestinationStatus.Revoked });
    const governing = governingDestination(
      [wide, narrow],
      'http://nav:7048/DynamicsNAV/OData/Company',
    );
    expect(governing?.id).toBe('narrow');
  });

  it('does not match another scheme, port, host, or a sibling path', () => {
    const row = destination({});
    expect(governingDestination([row], 'https://nav:7048/DynamicsNAV/OData')).toBeNull();
    expect(governingDestination([row], 'http://nav:7049/DynamicsNAV/OData')).toBeNull();
    expect(governingDestination([row], 'http://other:7048/DynamicsNAV/OData')).toBeNull();
    expect(governingDestination([row], 'http://nav:7048/DynamicsNAV/ODataAdmin')).toBeNull();
    expect(governingDestination([row], 'not a url')).toBeNull();
  });
});
