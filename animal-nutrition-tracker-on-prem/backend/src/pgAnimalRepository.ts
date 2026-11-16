import type { Pool } from 'pg';
import type { Animal, AnimalView, Member, MemberRole, MemberStatus, Species } from './animals';
import type { AnimalRepository } from './animalRepository';

interface AnimalRow {
  id: string;
  name: string;
  species: Species;
}

interface MemberRow {
  animal_id: string;
  email: string;
  user_sub: string | null;
  role: MemberRole;
  status: MemberStatus;
}

const toAnimal = ({ id, name, species }: AnimalRow): Animal => ({ id, name, species });

export function createPgAnimalRepository(pool: Pool): AnimalRepository {
  return {
    async linkUser({ sub, email }) {
      await pool.query('UPDATE animal_members SET user_sub = $1 WHERE email = $2 AND user_sub IS DISTINCT FROM $1', [
        sub,
        email.toLowerCase(),
      ]);
    },

    async listForUser(sub) {
      const { rows: mine } = await pool.query<AnimalRow & { role: MemberRole; status: MemberStatus }>(
        `SELECT a.id, a.name, a.species, m.role, m.status
         FROM animals a JOIN animal_members m ON m.animal_id = a.id
         WHERE m.user_sub = $1 ORDER BY a.created_at, a.id`,
        [sub]
      );
      if (mine.length === 0) return [];
      const { rows: people } = await pool.query<MemberRow>(
        `SELECT animal_id, email, user_sub, role, status FROM animal_members
         WHERE animal_id = ANY($1::text[]) ORDER BY created_at, email`,
        [mine.map((a) => a.id)]
      );
      return mine.map((a): AnimalView => {
        const members = people.filter((p) => p.animal_id === a.id);
        // Somebody who only has a pending invitation must not learn who else is on the animal.
        const visible: Member[] =
          a.status === 'active' ? members.map(({ email, role, status }) => ({ email, role, status })) : [];
        return { ...toAnimal(a), role: a.role, status: a.status, members: visible };
      });
    },

    async membership(animalId, sub) {
      const { rows } = await pool.query<{ role: MemberRole; status: MemberStatus }>(
        'SELECT role, status FROM animal_members WHERE animal_id = $1 AND user_sub = $2',
        [animalId, sub]
      );
      return rows[0];
    },

    async create(id, payload, owner) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('INSERT INTO animals (id, name, species) VALUES ($1, $2, $3)', [
          id,
          payload.name,
          payload.species,
        ]);
        await client.query(
          `INSERT INTO animal_members (animal_id, email, user_sub, role, status)
           VALUES ($1, $2, $3, 'owner', 'active')`,
          [id, owner.email.toLowerCase(), owner.sub]
        );
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
      return { id, ...payload };
    },

    async update(id, payload) {
      const { rows } = await pool.query<AnimalRow>(
        'UPDATE animals SET name = $2, species = $3 WHERE id = $1 RETURNING id, name, species',
        [id, payload.name, payload.species]
      );
      return rows[0] && toAnimal(rows[0]);
    },

    async delete(id) {
      const result = await pool.query('DELETE FROM animals WHERE id = $1', [id]);
      return (result.rowCount ?? 0) > 0;
    },

    async invite(animalId, email, invitedBy) {
      const result = await pool.query(
        `INSERT INTO animal_members (animal_id, email, role, status, invited_by)
         VALUES ($1, $2, 'member', 'pending', $3) ON CONFLICT DO NOTHING`,
        [animalId, email, invitedBy]
      );
      return (result.rowCount ?? 0) > 0;
    },

    async accept(animalId, sub) {
      const result = await pool.query(
        `UPDATE animal_members SET status = 'active' WHERE animal_id = $1 AND user_sub = $2 AND status = 'pending'`,
        [animalId, sub]
      );
      return (result.rowCount ?? 0) > 0;
    },

    async removeMember(animalId, email) {
      const result = await pool.query('DELETE FROM animal_members WHERE animal_id = $1 AND email = $2', [
        animalId,
        email,
      ]);
      return (result.rowCount ?? 0) > 0;
    },
  };
}
