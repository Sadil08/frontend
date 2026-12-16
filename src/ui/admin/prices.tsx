'use client';

/** The price list: what each action and each pack costs. A change applies to work started after it. */
import { useState, type FormEvent } from 'react';
import { Button, Input, useToast } from '@/ui/v2';
import { ApiError } from '@/services/apiErrors';
import { money, pricingService } from '@/services/pricingService';
import { ErrorBox, Loading, Panel, SelectField, useLoad } from './kit';

export function PricesPanel() {
  const data = useLoad(() => pricingService.list(), 'price-list');
  const toast = useToast();
  const [code, setCode] = useState('');
  const [credits, setCredits] = useState('');
  const [price, setPrice] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const pack = data.data?.packs.find((p) => p.code === code);

  const choose = (next: string) => {
    setCode(next);
    setError('');
    const p = data.data?.packs.find((x) => x.code === next);
    const a = data.data?.actions.find((x) => x.code === next);
    setCredits(String(p?.credits ?? a?.credits ?? ''));
    setPrice(p ? p.price.toFixed(2) : '');
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const n = Number(credits);
    const cost = Number(price);
    if (!code) return setError('Choose what to change');
    if (!Number.isInteger(n) || n < 1) return setError('Enter a whole number of credits');
    if (pack && !(cost >= 0.5)) return setError('Enter a price of 0.50 or more');
    setSaving(true);
    setError('');
    try {
      await pricingService.change(pack ? { code, credits: n, price: cost } : { code, credits: n });
      toast.push({ tone: 'positive', title: 'Price saved', body: 'It applies to work started from now.' });
      data.reload();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel title="Price list">
      {data.error && !data.data ? <ErrorBox error={data.error} what="the price list" onRetry={data.reload} /> : null}
      {data.loading && !data.data ? <Loading what="the price list" /> : null}
      {data.data ? (
        <>
          <ul className="adm-list mb-3" aria-label="Current prices">
            {data.data.packs.map((p) => (
              <li key={p.code}>
                <span>{p.label} pack</span>
                <span className="tabular-nums">{money(p)} for {p.credits} credits</span>
              </li>
            ))}
            {data.data.actions.map((a) => (
              <li key={a.code}>
                <span>{a.label}</span>
                <span className="tabular-nums">{a.credits} credits</span>
              </li>
            ))}
          </ul>
          <form onSubmit={save} className="adm-filters" aria-label="Change a price" noValidate>
            <SelectField
              label="What to change"
              value={code}
              onChange={(e) => choose(e.target.value)}
              options={[
                { value: '', label: 'Choose' },
                ...data.data.packs.map((p) => ({ value: p.code, label: `${p.label} pack` })),
                ...data.data.actions.map((a) => ({ value: a.code, label: a.label })),
              ]}
            />
            <Input label="Price in credits" inputMode="numeric" value={credits} onChange={(e) => setCredits(e.target.value)} error={error} autoComplete="off" />
            {pack ? <Input label={`Money price (${pack.currency})`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} autoComplete="off" /> : null}
            <div>
              <Button type="submit" loading={saving} loadingLabel="Saving">Save price</Button>
            </div>
          </form>
        </>
      ) : null}
    </Panel>
  );
}
