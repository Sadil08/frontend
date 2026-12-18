'use client';

import { useState } from 'react';
import { Button } from '@/ui/v2';
import { ActionError } from '../kit';
import apiClient from '@/utils/apiClient';
import { compressImage, COMPRESSION_PRESETS } from '@/utils/imageCompressor';

/**
 * A picture for a question or its model answer. The admin either reads it now, or keeps it for one batch read later
 * (one AI call for many pictures).
 */
export default function ImageField({
  label,
  paperId,
  queued,
  currentUrl,
  onExtracted,
  onQueue,
}: {
  label: string;
  paperId?: number;
  queued: boolean;
  currentUrl?: string;
  onExtracted: (text: string, imageUrl: string) => void;
  onQueue: (file: File) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState<'preparing' | 'reading' | null>(null);
  const [problem, setProblem] = useState<string>();
  const [preview, setPreview] = useState<string>();

  const choose = async (chosen: File | undefined) => {
    if (!chosen) return;
    setProblem(undefined);
    setBusy('preparing');
    try {
      setFile((await compressImage(chosen, COMPRESSION_PRESETS.ANSWER)).file);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'That picture could not be prepared.');
    } finally {
      setBusy(null);
    }
  };

  const readNow = async () => {
    if (!file) return;
    setBusy('reading');
    setProblem(undefined);
    try {
      const form = new FormData();
      form.append('file', file);
      if (paperId !== undefined) form.append('paperId', String(paperId));
      const { data } = await apiClient.post<{ extractedText: string; imageUrl: string; signedImageUrl?: string }>('/api/questions/extract-from-image', form);
      setPreview(data.signedImageUrl || data.imageUrl);
      onExtracted(data.extractedText, data.imageUrl);
      setFile(null);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'The picture could not be read.');
    } finally {
      setBusy(null);
    }
  };

  const shown = preview ?? currentUrl;
  return (
    <div className="flex flex-col gap-2 rounded-t-md border border-line p-3">
      <label className="flex flex-col gap-1 font-semibold">
        {label}
        <input
          type="file"
          accept="image/*"
          disabled={busy !== null}
          className="v2-focus font-normal"
          onChange={(e) => {
            void choose(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </label>
      {busy ? <p role="status">{busy === 'preparing' ? 'Preparing the picture…' : 'Reading the picture…'}</p> : null}
      {queued ? <p className="text-ink-soft">Queued. It is read when you process the batch.</p> : null}
      {file && !busy && !queued ? (
        <div className="adm-actions">
          <Button type="button" onClick={() => void readNow()}>
            Read it now
          </Button>
          <Button type="button" variant="secondary" onClick={() => onQueue(file)}>
            Add to batch
          </Button>
        </div>
      ) : null}
      {shown ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shown} alt={label} className="max-h-40 self-start rounded-t-sm border border-line" />
      ) : null}
      <ActionError>{problem}</ActionError>
    </div>
  );
}
