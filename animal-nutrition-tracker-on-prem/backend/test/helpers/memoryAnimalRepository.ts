import type { AnimalView, Factors, Member, MemberRole, MemberStatus, Species } from '../../src/animals';
import type { AnimalRepository } from '../../src/animalRepository';

interface StoredMember extends Member {
  animalId: string;
  sub?: string;
}

interface StoredAnimal {
  id: string;
  name: string;
  species: Species;
  factors: Factors;
}

export function createMemoryAnimalRepository(): AnimalRepository & { animals: StoredAnimal[]; members: StoredMember[] } {
  const animals: StoredAnimal[] = [];
  const members: StoredMember[] = [];
  const find = (animalId: string, sub: string) => members.find((m) => m.animalId === animalId && m.sub === sub);

  return {
    animals,
    members,
    async linkUser({ sub, email }) {
      for (const m of members) if (m.email === email.toLowerCase()) m.sub ??= sub;
    },
    async listForUser(sub) {
      return animals.flatMap((a): AnimalView[] => {
        const mine = find(a.id, sub);
        if (!mine) return [];
        const visible =
          mine.status === 'active'
            ? members.filter((m) => m.animalId === a.id).map(({ email, role, status }) => ({ email, role, status }))
            : [];
        return [{ ...a, role: mine.role, status: mine.status, members: visible }];
      });
    },
    async membership(animalId, sub) {
      const m = find(animalId, sub);
      return m && { role: m.role as MemberRole, status: m.status as MemberStatus };
    },
    async create(id, payload, owner) {
      animals.push({ id, ...payload });
      members.push({ animalId: id, email: owner.email.toLowerCase(), sub: owner.sub, role: 'owner', status: 'active' });
      return { id, ...payload };
    },
    async update(id, payload) {
      const animal = animals.find((a) => a.id === id);
      if (!animal) return undefined;
      Object.assign(animal, payload);
      return { ...animal };
    },
    async delete(id) {
      const index = animals.findIndex((a) => a.id === id);
      if (index === -1) return false;
      animals.splice(index, 1);
      for (let i = members.length - 1; i >= 0; i--) if (members[i].animalId === id) members.splice(i, 1);
      return true;
    },
    async invite(animalId, email) {
      if (members.some((m) => m.animalId === animalId && m.email === email)) return false;
      members.push({ animalId, email, role: 'member', status: 'pending' });
      return true;
    },
    async accept(animalId, sub) {
      const m = find(animalId, sub);
      if (m?.status !== 'pending') return false;
      m.status = 'active';
      return true;
    },
    async removeMember(animalId, email) {
      const index = members.findIndex((m) => m.animalId === animalId && m.email === email);
      if (index === -1) return false;
      members.splice(index, 1);
      return true;
    },
  };
}
