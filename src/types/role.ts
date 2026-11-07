export interface CompanionRole {
  id: string;
  name: string;
  description: string;
  image: string;
  traits: string[];
  speakingStyle: string;
  responseStyle: string;
  salutation: string;
  custom?: boolean;
  savedRemotely?: boolean;
  hasRemoteCopy?: boolean;
}

export type CompanionRoleInput = Omit<CompanionRole, 'id' | 'image' | 'custom' | 'savedRemotely' | 'hasRemoteCopy'> & {
  id?: string;
};
