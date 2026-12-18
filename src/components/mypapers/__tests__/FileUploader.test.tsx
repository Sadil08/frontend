// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import FileUploader from '../FileUploader';
import type { UploadedFile } from '@/types/marking';

afterEach(cleanup);
const pdf = (name = 'paper.pdf') => new File(['x'], name, { type: 'application/pdf' });
const ready = (id: string): UploadedFile => ({ fileId: id, kind: 'QUESTION_PAPER', contentType: 'application/pdf', bytes: 1, status: 'READY' });

describe('FileUploader', () => {
  it('uploads dropped files, shows progress, then reports ready ids', async () => {
    let finish!: (f: UploadedFile) => void;
    const upload = vi.fn((_f: File, _k: string, o: { onProgress: (p: { stage: 'uploading'; percent: number }) => void }) => {
      o.onProgress({ stage: 'uploading', percent: 40 });
      return new Promise<UploadedFile>((r) => (finish = r));
    });
    const onChange = vi.fn();
    render(<FileUploader kind="QUESTION_PAPER" label="Question paper" onChange={onChange} upload={upload as never} />);
    fireEvent.drop(screen.getByTestId('dropzone'), { dataTransfer: { files: [pdf()] } });

    const bar = await screen.findByRole('progressbar', { name: /paper\.pdf/ });
    expect(bar.getAttribute('aria-valuenow')).toBe('40');
    expect(onChange).toHaveBeenLastCalledWith({ fileIds: [], uploading: true });

    finish(ready('f1'));
    await screen.findByText('Uploaded');
    expect(onChange).toHaveBeenLastCalledWith({ fileIds: ['f1'], uploading: false });
    expect(upload.mock.calls[0][1]).toBe('QUESTION_PAPER');
  });

  it('accepts files chosen through the labelled input', async () => {
    const upload = vi.fn(async () => ready('f2'));
    const onChange = vi.fn();
    render(<FileUploader kind="MARK_SCHEME" label="Mark scheme" onChange={onChange} upload={upload as never} />);
    fireEvent.change(screen.getByLabelText('Mark scheme'), { target: { files: [pdf('ms.pdf')] } });
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith({ fileIds: ['f2'], uploading: false }));
  });

  it('shows the failure, lets the student retry, and remove', async () => {
    const upload = vi.fn().mockRejectedValueOnce(new Error('Upload failed. Check your connection.')).mockResolvedValueOnce(ready('f3'));
    const onChange = vi.fn();
    render(<FileUploader kind="QUESTION_PAPER" label="Question paper" onChange={onChange} upload={upload as never} />);
    fireEvent.drop(screen.getByTestId('dropzone'), { dataTransfer: { files: [pdf()] } });
    expect((await screen.findByRole('alert')).textContent).toMatch(/Upload failed/);
    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    await screen.findByText('Uploaded');
    expect(onChange).toHaveBeenLastCalledWith({ fileIds: ['f3'], uploading: false });
    fireEvent.click(screen.getByRole('button', { name: /Remove/ }));
    expect(onChange).toHaveBeenLastCalledWith({ fileIds: [], uploading: false });
    expect(screen.queryByText('paper.pdf')).toBeNull();
  });
});

describe('FileUploader concurrency (M12)', () => {
  it('runs at most 3 uploads at once and starts the next as each finishes', async () => {
    const gates: ((f: UploadedFile) => void)[] = [];
    let active = 0;
    let peak = 0;
    const upload = vi.fn(() => {
      active++;
      peak = Math.max(peak, active);
      return new Promise<UploadedFile>((r) =>
        gates.push((f) => {
          active--;
          r(f);
        })
      );
    });
    render(<FileUploader kind="QUESTION_PAPER" label="Question paper" onChange={vi.fn()} upload={upload as never} />);
    fireEvent.drop(screen.getByTestId('dropzone'), { dataTransfer: { files: Array.from({ length: 7 }, (_, i) => pdf(`f${i}.pdf`)) } });
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(3));
    expect(screen.getAllByText('Waiting…')).toHaveLength(4);
    gates.shift()!(ready('a'));
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(4));
    while (gates.length) {
      gates.shift()!(ready('x'));
      await new Promise((r) => setTimeout(r, 0));
    }
    await waitFor(() => expect(screen.getAllByText('Uploaded')).toHaveLength(7));
    expect(peak).toBe(3);
  });

  it('removing a file that is uploading aborts it', async () => {
    let signal: AbortSignal | undefined;
    const upload = vi.fn((_f: File, _k: string, o: { signal?: AbortSignal }) => {
      signal = o.signal;
      return new Promise<UploadedFile>(() => undefined);
    });
    render(<FileUploader kind="QUESTION_PAPER" label="Question paper" onChange={vi.fn()} upload={upload as never} />);
    fireEvent.drop(screen.getByTestId('dropzone'), { dataTransfer: { files: [pdf()] } });
    await waitFor(() => expect(upload).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: /Remove/ }));
    expect(signal?.aborted).toBe(true);
  });
});
