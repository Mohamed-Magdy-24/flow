import type { DocumentListItem, DocumentStatus, Profile } from './types';

export type ProfileDto = Profile;
export type DocumentListItemDto = DocumentListItem;

export function profileFromDto(dto: ProfileDto): Profile {
  return { ...dto };
}

export function profileToDto(profile: Profile): ProfileDto {
  return { ...profile };
}

export function documentListItemFromDto(dto: DocumentListItemDto): DocumentListItem {
  return { ...dto, status: dto.status as DocumentStatus };
}

export function documentListItemToDto(item: DocumentListItem): DocumentListItemDto {
  return { ...item };
}
