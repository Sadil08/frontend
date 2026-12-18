'use client';

import { useRef, useState } from 'react';
import { useI18n } from '@/i18n';
import type { Explanation } from '@/services/explanationService';
import { Button } from '@/ui/v2/Button';
import { Sheet } from '@/ui/v2/Sheet';
import ExplanationPlayer from './ExplanationPlayer';

/**
 * A made video plays in a dialog with room for its pictures, not inside the narrow panel that asked for it.
 * One made just now opens by itself; an older one waits for the button.
 */
export default function WatchVideo({ explanation, fresh }: { explanation: Explanation; fresh: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(fresh);
  const opener = useRef<HTMLDivElement>(null);
  const close = () => {
    setOpen(false);
    opener.current?.querySelector('button')?.focus();
  };
  return (
    <div ref={opener}>
      <Button onClick={() => setOpen(true)}>{t('video.watch')}</Button>
      <Sheet open={open} onClose={close} title={t('video.yours')} centered>
        <ExplanationPlayer explanation={explanation} />
      </Sheet>
    </div>
  );
}
