import type { EtaProfile } from '../../shared/api/types';

export interface EtaFormState {
  rin: string;
  name: string;
  activityCode: string;
  branchId: string;
  serialPrefix: string;
  governate: string;
  regionCity: string;
  street: string;
  buildingNumber: string;
  postalCode: string;
  floor: string;
  room: string;
  landmark: string;
  additionalInformation: string;
  environment: 'preproduction' | 'production';
  clientId: string;
  clientSecret: string;
  verificationUrlTemplate: string;
}

export const EMPTY_ETA_FORM: EtaFormState = {
  rin: '',
  name: '',
  activityCode: '',
  branchId: '0',
  serialPrefix: '',
  governate: '',
  regionCity: '',
  street: '',
  buildingNumber: '',
  postalCode: '',
  floor: '',
  room: '',
  landmark: '',
  additionalInformation: '',
  environment: 'preproduction',
  clientId: '',
  clientSecret: '',
  verificationUrlTemplate: '',
};

export function etaFormFromProfile(profile: EtaProfile | undefined): EtaFormState {
  if (!profile?.configured) return EMPTY_ETA_FORM;
  return {
    rin: profile.rin ?? '',
    name: profile.name ?? '',
    activityCode: profile.activityCode ?? '',
    branchId: profile.branchId ?? '0',
    serialPrefix: profile.serialPrefix ?? '',
    governate: profile.address?.governate ?? '',
    regionCity: profile.address?.regionCity ?? '',
    street: profile.address?.street ?? '',
    buildingNumber: profile.address?.buildingNumber ?? '',
    postalCode: profile.address?.postalCode ?? '',
    floor: profile.address?.floor ?? '',
    room: profile.address?.room ?? '',
    landmark: profile.address?.landmark ?? '',
    additionalInformation: profile.address?.additionalInformation ?? '',
    environment: profile.environment ?? 'preproduction',
    clientId: profile.clientId ?? '',
    clientSecret: '',
    verificationUrlTemplate: profile.verificationUrlTemplate ?? '',
  };
}

export const blankEta = (value: string): string | null =>
  value.trim().length === 0 ? null : value.trim();

/** The profile as the API takes it: trimmed, blanks as null, the secret only when retyped. */
export function etaProfilePayload(form: EtaFormState) {
  return {
    rin: form.rin.trim(),
    name: form.name.trim(),
    activityCode: form.activityCode.trim(),
    branchId: form.branchId.trim(),
    serialPrefix: blankEta(form.serialPrefix),
    address: {
      country: 'EG',
      governate: form.governate.trim(),
      regionCity: form.regionCity.trim(),
      street: form.street.trim(),
      buildingNumber: form.buildingNumber.trim(),
      postalCode: blankEta(form.postalCode),
      floor: blankEta(form.floor),
      room: blankEta(form.room),
      landmark: blankEta(form.landmark),
      additionalInformation: blankEta(form.additionalInformation),
    },
    environment: form.environment,
    clientId: blankEta(form.clientId),
    ...(form.clientSecret.trim().length > 0 ? { clientSecret: form.clientSecret } : {}),
    verificationUrlTemplate: blankEta(form.verificationUrlTemplate),
  };
}
