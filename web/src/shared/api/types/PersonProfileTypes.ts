/** A colleague's profile: the facts the system holds, and figures only for a monitoring viewer. */
export interface PersonProfile {
  id: string;
  fullName: string;
  publicId: string;
  hasAvatar: boolean;
  jobTitle: string | null;
  departmentNameEn: string | null;
  departmentNameAr: string | null;
  sites: { id: string; code: string; nameEn: string; nameAr: string }[];
  roles: string[];
  figures: { counts: { raised: number; approved: number }; waitingOnThem: number } | null;
}
