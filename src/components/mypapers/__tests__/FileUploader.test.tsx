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
