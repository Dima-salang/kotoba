import {
  scheduleSrsCard,
  type SrsCardState,
  type SrsRating,
} from '../../services/srs';
import type { KotobaLocalStore } from './store';

export function loadDueSrsCardsFromStore(
  store: KotobaLocalStore
): SrsCardState[] {
  const nowIso = new Date().toISOString();
  return store
    .getState()
    .srsCards.filter((c) => c.dueDate <= nowIso)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

export function loadAllSrsCardsFromStore(
  store: KotobaLocalStore
): SrsCardState[] {
  return [...store.getState().srsCards].sort((a, b) =>
    a.dueDate.localeCompare(b.dueDate)
  );
}

export function submitSrsReviewInStore(
  store: KotobaLocalStore,
  card: SrsCardState,
  rating: SrsRating
): SrsCardState {
  const updated = scheduleSrsCard(card, rating, new Date());

  store.setState((state) => ({
    srsCards: state.srsCards.map((c) =>
      c.itemId === card.itemId ? updated : c
    ),
  }));

  return updated;
}
