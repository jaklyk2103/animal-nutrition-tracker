import type { Animal, AnimalPayload, AnimalView, Identity, MemberRole, MemberStatus } from './animals';

export interface Membership {
  role: MemberRole;
  status: MemberStatus;
}

export interface AnimalRepository {
  /** Remembers the Keycloak user on the memberships created for their email before they ever logged in.
   *  Memberships that already belong to an account are never moved: anybody can register, with any unused email. */
  linkUser(identity: Identity): Promise<void>;
  /** Animals the user is an active member of, plus the ones they have a pending invitation to. */
  listForUser(sub: string): Promise<AnimalView[]>;
  membership(animalId: string, sub: string): Promise<Membership | undefined>;
  create(id: string, payload: AnimalPayload, owner: Identity): Promise<Animal>;
  update(id: string, payload: AnimalPayload): Promise<Animal | undefined>;
  delete(id: string): Promise<boolean>;
  /** Adds a pending membership; returns false when the email already is on the animal. */
  invite(animalId: string, email: string, invitedBy: string): Promise<boolean>;
  /** Turns the user's pending invitation into an active membership. */
  accept(animalId: string, sub: string): Promise<boolean>;
  /** Removes a membership (leave, decline, cancel an invitation or remove a person). */
  removeMember(animalId: string, email: string): Promise<boolean>;
}
