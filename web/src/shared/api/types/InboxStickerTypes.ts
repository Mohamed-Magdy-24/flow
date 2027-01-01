/** One sticker in a person's own set (his section 14: "create stickers"). */
export interface DmSticker {
  id: string;
  label: string;
  file_name: string;
  mime_type: string;
  byte_size: number;
  created_at: string;
}
