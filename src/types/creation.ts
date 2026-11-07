/** Local creation contract; no remote generation or API dependency. */
export type CreationKind = 'letter' | 'picture' | 'story';
export interface CreationRecord {
  id: string;
  kind: CreationKind;
  title: string;
  content: string;
  image?: string;
  date: string;
  status: 'draft' | 'finished';
  favorite: boolean;
}
export type CreationInput = Omit<CreationRecord, 'id' | 'date' | 'favorite'> & { id?: string };
