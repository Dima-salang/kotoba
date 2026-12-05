import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, Layers } from 'lucide-react';
import {
  loadDueSrsCards,
  submitSrsReview,
} from '../../services/kotoba-repository';
import {
  previewSrsIntervals,
  type SrsCardState,
  type SrsRating,
} from '../../services/srs';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ProgressBar } from '../ui/ProgressBar';

interface ReviewViewProps {
  onReviewsUpdated: () => void;
}

const RATINGS: Array<{
  rating: SrsRating;
  label: string;
  variant: 'danger' | 'secondary' | 'primary' | 'success';
}> = [
  { rating: 'again', label: 'Again', variant: 'danger' },
  { rating: 'hard', label: 'Hard', variant: 'secondary' },
  { rating: 'good', label: 'Good', variant: 'primary' },
  { rating: 'easy', label: 'Easy', variant: 'success' },
];

export function ReviewView({ onReviewsUpdated }: ReviewViewProps) {
  const [queue, setQueue] = useState<SrsCardState[]>([]);
  const [initialTotal, setInitialTotal] = useState(0);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    const cards = await loadDueSrsCards();
    setQueue(cards);
    setInitialTotal(cards.length);
    setReviewedCount(0);
    setRevealed(false);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  const currentCard = queue[0];

  const handleRate = async (rating: SrsRating) => {
    if (!currentCard) return;
    const updated = await submitSrsReview(currentCard, rating);

    setQueue((prev) => {
      const rest = prev.slice(1);
      return rating === 'again' ? [...rest, updated] : rest;
    });
    if (rating !== 'again') {
      setReviewedCount((c) => c + 1);
    }
    setRevealed(false);
    onReviewsUpdated();
  };

  if (loading) {
    return <Card>Loading due SRS cards...</Card>;
  }

  if (!currentCard) {
    return (
      <EmptyState
        icon={<CheckCircle2 size={36} />}
        title="All caught up!"
        description="You have no spaced-repetition cards due right now. Complete more lessons or import a new unit to add concepts."
        action={
          <Button variant="secondary" onClick={loadQueue}>
            <Layers size={16} />
            CHECK AGAIN
          </Button>
        }
      />
    );
  }

  const intervals = previewSrsIntervals(currentCard);

  return (
    <div className="max-w-xl mx-auto">
      <div className="flex items-center justify-between mb-3.5">
        <h1 className="text-2xl font-black">SRS Review</h1>
        <Badge variant="accent">{queue.length} remaining</Badge>
      </div>

      <div className="mb-6">
        <ProgressBar
          value={reviewedCount}
          max={Math.max(1, initialTotal)}
          label="Review progress"
        />
      </div>

      <Card
        className="min-h-[260px] flex flex-col items-center justify-center text-center p-8 cursor-pointer border-b-4 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
        onClick={() => !revealed && setRevealed(true)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === ' ' || e.key === 'Enter') && !revealed) {
            e.preventDefault();
            setRevealed(true);
          }
        }}
      >
        <div className="mb-3">
          <Badge variant="neutral">{currentCard.itemId}</Badge>
        </div>

        <div className="text-3xl font-black text-slate-900 dark:text-white">
          {currentCard.front}
        </div>

        {revealed ? (
          <div className="mt-5 pt-5 border-t-2 border-dashed border-slate-200 dark:border-slate-700 text-lg font-bold text-slate-600 dark:text-slate-300 w-full">
            {currentCard.back}
          </div>
        ) : (
          <div className="mt-6 text-sm font-bold text-slate-400">
            Tap card or press Space to reveal answer
          </div>
        )}
      </Card>

      {!revealed ? (
        <div className="mt-5 flex justify-center">
          <Button size="lg" variant="primary" onClick={() => setRevealed(true)}>
            <Eye size={18} />
            SHOW ANSWER
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
          {RATINGS.map(({ rating, label, variant }) => (
            <Button
              key={rating}
              variant={variant}
              size="md"
              onClick={() => void handleRate(rating)}
              className="flex-col gap-0.5 py-2.5"
            >
              <span>{label}</span>
              <span className="text-xs opacity-85 font-bold">{intervals[rating]}</span>
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
