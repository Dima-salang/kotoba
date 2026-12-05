import { asc, eq, lte } from 'drizzle-orm';
import { srsCards } from '../../db/schema';
import {
  scheduleSrsCard,
  type SrsCardState,
  type SrsRating,
} from '../../services/srs';
import type { KotobaDb } from '../types';

export async function loadDueSrsCardsFromDb(
  db: KotobaDb
): Promise<SrsCardState[]> {
  const nowIso = new Date().toISOString();
  return db
    .select()
    .from(srsCards)
    .where(lte(srsCards.dueDate, nowIso))
    .orderBy(asc(srsCards.dueDate));
}

export async function loadAllSrsCardsFromDb(
  db: KotobaDb
): Promise<SrsCardState[]> {
  return db.select().from(srsCards).orderBy(asc(srsCards.dueDate));
}

export async function submitSrsReviewInDb(
  db: KotobaDb,
  card: SrsCardState,
  rating: SrsRating
): Promise<SrsCardState> {
  const updated = scheduleSrsCard(card, rating, new Date());

  await db
    .update(srsCards)
    .set({
      dueDate: updated.dueDate,
      stability: updated.stability,
      difficulty: updated.difficulty,
      reps: updated.reps,
      lapses: updated.lapses,
    })
    .where(eq(srsCards.itemId, card.itemId));

  return updated;
}
