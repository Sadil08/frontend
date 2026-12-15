// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/services/uploadService', () => ({ uploadService: { upload: vi.fn(), getUrl: vi.fn() } }));
vi.mock('@/services/myPaperService', () => ({ myPaperService: { list: vi.fn(), get: vi.fn() } }));
vi.mock('../CropTool', () => ({
  default: ({ onCrop, onCancel }: { onCrop: (f: File) => void; onCancel: () => void }) => (
    <div>
      <button onClick={() => onCrop(new File(['x'], 'crop.jpg', { type: 'image/jpeg' }))}>mock use</button>
      <button onClick={onCancel}>mock cancel</button>
    </div>
  ),
}));

import { NoCreditError } from '@/services/apiErrors';
import { myPaperService } from '@/services/myPaperService';
import { uploadService } from '@/services/uploadService';
import AddCrop from '../AddCrop';

const upload = vi.mocked(uploadService.upload);
const getUrl = vi.mocked(uploadService.getUrl);
const list = vi.mocked(myPaperService.list);
const get = vi.mocked(myPaperService.get);

beforeEach(() => {
  upload.mockReset();
  getUrl.mockReset();
  list.mockReset();
  get.mockReset();
  URL.createObjectURL = vi.fn(() => 'blob:local');
  URL.revokeObjectURL = vi.fn();
});
afterEach(cleanup);

describe('adding a cropped picture', () => {
  it('a photo from the device is cropped, and only the cropped file is uploaded as a note picture', async () => {
    upload.mockResolvedValue({ fileId: 'f1', kind: 'NOTE_IMAGE', contentType: 'image/jpeg', bytes: 1, status: 'READY' });
    const added = vi.fn();
    render(<AddCrop onAdd={added} onClose={() => undefined} />);
    const input = screen.getByLabelText('A photo from this device') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['whole page'], 'page.png', { type: 'image/png' })] } });
    fireEvent.click(await screen.findByText('mock use'));
    await waitFor(() => expect(added).toHaveBeenCalledWith('f1'));
    expect(upload).toHaveBeenCalledTimes(1);
    const [file, kind] = upload.mock.calls[0];
    expect(kind).toBe('NOTE_IMAGE');
    expect((file as File).name).toBe('crop.jpg');
  });

  it('cancelling the crop goes back to the choices without uploading', async () => {
    render(<AddCrop onAdd={() => undefined} onClose={() => undefined} />);
    fireEvent.change(screen.getByLabelText('A photo from this device'), { target: { files: [new File(['x'], 'p.png', { type: 'image/png' })] } });
    fireEvent.click(await screen.findByText('mock cancel'));
    expect(await screen.findByText('A photo page of one of my papers')).toBeTruthy();
    expect(upload).not.toHaveBeenCalled();
  });

  it('shows the reason and lets the student try again when the upload fails', async () => {
    upload.mockRejectedValue(new Error('Storage limit reached'));
    render(<AddCrop onAdd={() => undefined} onClose={() => undefined} />);
    fireEvent.change(screen.getByLabelText('A photo from this device'), { target: { files: [new File(['x'], 'p.png', { type: 'image/png' })] } });
    fireEvent.click(await screen.findByText('mock use'));
    expect(await screen.findByText('Storage limit reached')).toBeTruthy();
    expect(screen.getByText('mock use')).toBeTruthy();
  });

  it('asks for the paper list once, even when it fails and the panel redraws', async () => {
    list.mockRejectedValue(new Error('x'));
    render(<AddCrop onAdd={() => undefined} onClose={() => undefined} />);
    fireEvent.click(screen.getByText('A photo page of one of my papers'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    await new Promise((r) => setTimeout(r, 50));
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('a failed paper list can be left with Back and tried again', async () => {
    list.mockRejectedValueOnce(new Error('x')).mockResolvedValue([{ id: '7', title: 'Paper 1' } as never]);
    render(<AddCrop onAdd={() => undefined} onClose={() => undefined} />);
    fireEvent.click(screen.getByText('A photo page of one of my papers'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.click(screen.getByText('A photo page of one of my papers'));
    expect(await screen.findByText('Paper 1')).toBeTruthy();
  });

  it('a paper page: only photo pages of the question paper are offered, and a PDF paper says so', async () => {
    list.mockResolvedValue([{ id: '7', title: 'Paper 1' } as never, { id: '8', title: 'A PDF paper' } as never]);
    get.mockImplementation(async (id: string) =>
      (id === '7'
        ? { files: [{ fileId: 'a', role: 'QUESTION_PAPER', contentType: 'image/png' }, { fileId: 'b', role: 'MARK_SCHEME', contentType: 'image/png' }, { fileId: 'c', role: 'QUESTION_PAPER', contentType: 'image/jpeg' }] }
        : { files: [{ fileId: 'd', role: 'QUESTION_PAPER', contentType: 'application/pdf' }] }) as never,
    );
    getUrl.mockResolvedValue({ url: 'http://x/a.png', expiresInSeconds: 300 });
    render(<AddCrop onAdd={() => undefined} onClose={() => undefined} />);
    fireEvent.click(screen.getByText('A photo page of one of my papers'));
    fireEvent.click(await screen.findByText('Paper 1'));
    const pages = await screen.findAllByRole('button', { name: /Page \d/ });
    expect(pages.map((p) => p.textContent)).toEqual(['Page 1', 'Page 2']);
    fireEvent.click(pages[1]);
    await waitFor(() => expect(getUrl).toHaveBeenCalledWith('c'));
    expect(await screen.findByText('mock use')).toBeTruthy();
    cleanup();

    render(<AddCrop onAdd={() => undefined} onClose={() => undefined} />);
    fireEvent.click(screen.getByText('A photo page of one of my papers'));
    fireEvent.click(await screen.findByText('A PDF paper'));
    expect(await screen.findByText(/A PDF cannot be cropped yet/)).toBeTruthy();
  });

  it('a refused upload (402) explains the storage, not paper credits', async () => {
    upload.mockRejectedValue(new NoCreditError());
    render(<AddCrop onAdd={vi.fn()} onClose={() => undefined} />);
    const input = screen.getByLabelText('A photo from this device') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(['x'], 'p.jpg', { type: 'image/jpeg' })] } });
    fireEvent.click(await screen.findByText('mock use'));
    expect(await screen.findByText(/over the free picture storage/)).toBeTruthy();
    expect(screen.queryByText(/paper credits/)).toBeNull();
  });
});
