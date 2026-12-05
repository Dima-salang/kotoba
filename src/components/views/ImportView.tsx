import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, FileJson, Sparkles, Upload } from 'lucide-react';
import { SAMPLE_IMPORT_TEMPLATE } from '../../data/starter-course';
import { parseCourseBundle } from '../../services/course-importer';
import { importNormalizedCourse } from '../../services/kotoba-repository';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';

interface ImportViewProps {
  onImported: () => void;
}

export function ImportView({ onImported }: ImportViewProps) {
  const [rawText, setRawText] = useState('');
  const [importing, setImporting] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const parsed = useMemo(() => {
    if (!rawText.trim()) return null;
    return parseCourseBundle(rawText);
  }, [rawText]);

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    setStatusMessage(null);
  };

  const handleImport = async () => {
    if (!parsed || !parsed.ok) return;
    setImporting(true);
    setStatusMessage(null);
    const result = await importNormalizedCourse(parsed.value);
    setImporting(false);

    if (!result.ok) {
      setStatusMessage({ kind: 'error', text: result.error });
      return;
    }

    setStatusMessage({
      kind: 'success',
      text: `Imported "${parsed.value.title}" (${parsed.value.lessons.length} lesson(s)).`,
    });
    setRawText('');
    onImported();
  };

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-2xl font-black mb-1">Import Course Bundle</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Paste an LLM-generated JSON course bundle (fenced or raw) to validate and add it
          to your learning path.
        </p>
      </div>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2.5 mb-3">
          <div className="flex flex-wrap gap-2.5">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setRawText(SAMPLE_IMPORT_TEMPLATE);
                setStatusMessage(null);
              }}
            >
              <Sparkles size={15} />
              LOAD SAMPLE
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
            >
              <FileJson size={15} />
              CHOOSE .JSON
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json,text/plain"
              className="hidden"
              onChange={(e) => void handleFileUpload(e.target.files?.[0])}
            />
          </div>

          {rawText && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setRawText('');
                setStatusMessage(null);
              }}
            >
              Clear
            </Button>
          )}
        </div>

        <textarea
          className="w-full min-h-[240px] p-3.5 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-xs md:text-sm focus:outline-none focus:border-duo-blue resize-y"
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            setStatusMessage(null);
          }}
          placeholder='Paste JSON here, e.g. {"subject": "Japanese", "unitTitle": "...", "lessons": [...]}'
          aria-label="Course bundle JSON input"
        />

        {parsed && !parsed.ok && (
          <div className="mt-3 px-4 py-2.5 rounded-xl bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 text-sm font-bold">
            {parsed.error}
          </div>
        )}

        {parsed && parsed.ok && (
          <div className="mt-3.5 p-4 rounded-2xl bg-lime-100 dark:bg-lime-900/30 text-lime-900 dark:text-lime-200">
            <div className="flex items-center gap-2 font-extrabold">
              <CheckCircle2 size={18} />
              Valid Course Bundle Ready
            </div>
            <div className="flex flex-wrap gap-2 mt-2.5">
              <Badge variant="accent">{parsed.value.subject}</Badge>
              <Badge variant="neutral">{parsed.value.title}</Badge>
              <Badge variant="success">{parsed.value.lessons.length} lesson(s)</Badge>
              <Badge variant="neutral">
                {parsed.value.lessons.reduce((sum, l) => sum + l.exercises.length, 0)}{' '}
                exercise(s)
              </Badge>
              <Badge variant="neutral">{parsed.value.concepts.length} SRS concept(s)</Badge>
            </div>
          </div>
        )}

        {statusMessage && (
          <div
            className={`mt-3 px-4 py-2.5 rounded-xl text-sm font-bold ${
              statusMessage.kind === 'success'
                ? 'bg-lime-100 dark:bg-lime-900/30 text-lime-900 dark:text-lime-200'
                : 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300'
            }`}
          >
            {statusMessage.text}
          </div>
        )}

        <div className="mt-4 flex justify-end">
          <Button
            size="lg"
            variant="success"
            disabled={!parsed?.ok || importing}
            onClick={() => void handleImport()}
          >
            <Upload size={16} />
            {importing ? 'IMPORTING...' : 'IMPORT COURSE'}
          </Button>
        </div>
      </Card>
    </div>
  );
}
