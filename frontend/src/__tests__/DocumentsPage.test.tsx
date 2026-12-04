import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DocumentsPage } from '../pages/DocumentsPage';
import { DocumentDetailsPage } from '../pages/DocumentDetailsPage';
import { apiClient } from '../services/apiClient';
import { useAppStore } from '../store/useAppStore';

const DOC_1 = {
  id: '11111111-1111-1111-1111-111111111111',
  filename: 'Architecture_Spec.pdf',
  fileType: 'PDF' as const,
  mimeType: 'application/pdf',
  fileSize: 204800,
  checksum: 'a'.repeat(64),
  status: 'UPLOADED' as const,
  currentVersion: 1,
  versionCount: 1,
  createdAt: '2026-12-04T09:00:00Z',
  updatedAt: '2026-12-04T09:00:00Z',
};

const DOC_2 = {
  id: '22222222-2222-2222-2222-222222222222',
  filename: 'Compliance_Policy.docx',
  fileType: 'DOCX' as const,
  mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  fileSize: 98400,
  checksum: 'b'.repeat(64),
  status: 'READY' as const,
  currentVersion: 2,
  versionCount: 2,
  createdAt: '2026-12-04T08:00:00Z',
  updatedAt: '2026-12-04T08:30:00Z',
};

function makeAxiosHttpError(status: number, message: string): AxiosError {
  const headers = new AxiosHeaders({ 'content-type': 'application/json' });
  return new AxiosError(
    message,
    'ERR_BAD_REQUEST',
    undefined,
    undefined,
    {
      status,
      statusText: 'Error',
      headers,
      config: { headers },
      data: { status, message },
    }
  );
}

describe('Phase 4 Document Upload & Management UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    useAppStore.setState({
      documents: [],
      documentSourceMode: 'backend',
      documentsError: null,
      isLoadingDocuments: false,
      documentPagination: {
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fetches paginated documents from /api/documents and supports search, type, and status filters', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockImplementation(async (url, config) => {
      if (url === '/documents') {
        const params = (config?.params ?? {}) as Record<string, string | number>;
        if (params.page === 1) {
          return {
            data: {
              items: [DOC_2],
              page: 1,
              size: 10,
              totalElements: 2,
              totalPages: 2,
              hasNext: false,
              hasPrevious: true,
            },
          };
        }
        return {
          data: {
            items: params.fileType === 'DOCX' ? [DOC_2] : [DOC_1, DOC_2],
            page: 0,
            size: 10,
            totalElements: 2,
            totalPages: 2,
            hasNext: true,
            hasPrevious: false,
          },
        };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DocumentsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Architecture_Spec.pdf')).toBeInTheDocument();
    expect(screen.getByText('Connected to Spring Boot /api/documents')).toBeInTheDocument();
    expect(screen.getByText('v1')).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'DOCX' }));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        '/documents',
        expect.objectContaining({
          params: expect.objectContaining({ fileType: 'DOCX', page: 0 }),
        })
      );
    });

    await user.click(screen.getByRole('button', { name: /Next/i }));
    await waitFor(() => {
      expect(getSpy).toHaveBeenCalledWith(
        '/documents',
        expect.objectContaining({
          params: expect.objectContaining({ page: 1 }),
        })
      );
    });
  });

  it('validates unsupported and empty files client-side and uploads valid files with UPLOADED status', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        items: [],
        page: 0,
        size: 10,
        totalElements: 0,
        totalPages: 0,
        hasNext: false,
        hasPrevious: false,
      },
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: DOC_1,
    });

    const user = userEvent.setup({ applyAccept: false });
    render(
      <MemoryRouter>
        <DocumentsPage />
      </MemoryRouter>
    );

    const fileInput = screen.getByLabelText(/Upload PDF, DOCX, or TXT documents/i);

    const badFile = new File(['MZ'], 'malware.exe', { type: 'application/octet-stream' });
    const emptyFile = new File([], 'empty.txt', { type: 'text/plain' });

    await user.upload(fileInput, [badFile, emptyFile]);
    expect(await screen.findByText(/Unsupported file format/i)).toBeInTheDocument();
    expect(screen.getByText(/File is empty \(0 bytes\)/i)).toBeInTheDocument();
    expect(postSpy).not.toHaveBeenCalled();

    const validPdf = new File(['%PDF-1.4\n1 0 obj\n%%EOF'], 'Architecture_Spec.pdf', {
      type: 'application/pdf',
    });
    await user.upload(fileInput, validPdf);

    expect(await screen.findByText(/Uploaded \(UPLOADED\)/i)).toBeInTheDocument();
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith(
      '/documents',
      expect.any(FormData),
      expect.objectContaining({
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    );
  });

  it('surfaces backend 409 duplicate upload error without faking success', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        items: [DOC_1],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
    });
    vi.spyOn(apiClient, 'post').mockRejectedValue(
      makeAxiosHttpError(409, 'A document with identical content already exists in your library.')
    );

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DocumentsPage />
      </MemoryRouter>
    );

    const fileInput = screen.getByLabelText(/Upload PDF, DOCX, or TXT documents/i);
    const dupPdf = new File(['%PDF-1.4\n1 0 obj\n%%EOF'], 'Duplicate.pdf', {
      type: 'application/pdf',
    });

    await user.upload(fileInput, dupPdf);

    expect(
      await screen.findByText(/A document with identical content already exists in your library\./i)
    ).toBeInTheDocument();
  });

  it('supports renaming and confirmed deletion via PATCH and DELETE /api/documents/{id}', async () => {
    let currentDocs = [DOC_1];
    vi.spyOn(apiClient, 'get').mockImplementation(async () => ({
      data: {
        items: currentDocs,
        page: 0,
        size: 10,
        totalElements: currentDocs.length,
        totalPages: 1,
        hasNext: false,
        hasPrevious: false,
      },
    }));

    const patchSpy = vi.spyOn(apiClient, 'patch').mockImplementation(async () => {
      const updated = { ...DOC_1, filename: 'Renamed_Spec.pdf' };
      currentDocs = [updated];
      return { data: updated };
    });

    const deleteSpy = vi.spyOn(apiClient, 'delete').mockImplementation(async () => {
      currentDocs = [];
      return { status: 204 };
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <DocumentsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Architecture_Spec.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Rename Architecture_Spec.pdf' }));
    const renameInput = screen.getByLabelText('New document filename');
    await user.clear(renameInput);
    await user.type(renameInput, 'Renamed_Spec.pdf');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(patchSpy).toHaveBeenCalledWith(`/documents/${DOC_1.id}`, {
      filename: 'Renamed_Spec.pdf',
    });
    expect(await screen.findByText('Renamed_Spec.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete Renamed_Spec.pdf' }));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Delete document\?/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Confirm Delete' }));
    expect(deleteSpy).toHaveBeenCalledWith(`/documents/${DOC_1.id}`);
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });

  it('loads version history on DocumentDetailsPage and uploads a new version', async () => {
    const updatedDoc = { ...DOC_1, currentVersion: 2, versionCount: 2 };
    let versionCount = 1;

    vi.spyOn(apiClient, 'get').mockImplementation(async (url) => {
      if (url === `/documents/${DOC_1.id}`) {
        return { data: versionCount === 1 ? DOC_1 : updatedDoc };
      }
      if (url === `/documents/${DOC_1.id}/versions`) {
        const versions =
          versionCount === 1
            ? [
                {
                  versionId: 'v-1',
                  documentId: DOC_1.id,
                  versionNumber: 1,
                  originalFilename: 'Architecture_Spec.pdf',
                  mimeType: 'application/pdf',
                  fileSize: 204800,
                  checksum: 'a'.repeat(64),
                  createdAt: '2026-12-04T09:00:00Z',
                },
              ]
            : [
                {
                  versionId: 'v-2',
                  documentId: DOC_1.id,
                  versionNumber: 2,
                  originalFilename: 'Architecture_Spec_v2.pdf',
                  mimeType: 'application/pdf',
                  fileSize: 215000,
                  checksum: 'c'.repeat(64),
                  createdAt: '2026-12-04T10:00:00Z',
                },
                {
                  versionId: 'v-1',
                  documentId: DOC_1.id,
                  versionNumber: 1,
                  originalFilename: 'Architecture_Spec.pdf',
                  mimeType: 'application/pdf',
                  fileSize: 204800,
                  checksum: 'a'.repeat(64),
                  createdAt: '2026-12-04T09:00:00Z',
                },
              ];
        return { data: versions };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    const postSpy = vi.spyOn(apiClient, 'post').mockImplementation(async () => {
      versionCount = 2;
      return { data: updatedDoc };
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={[`/app/documents/${DOC_1.id}`]}>
        <Routes>
          <Route path="/app/documents/:id" element={<DocumentDetailsPage />} />
        </Routes>
      </MemoryRouter>
    );

    expect(await screen.findByText('Version History (1)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download v1' })).toBeInTheDocument();

    const versionInput = screen.getByLabelText(/Upload a new version/i);
    const v2Pdf = new File(['%PDF-1.7\n%v2\n%%EOF'], 'Architecture_Spec_v2.pdf', {
      type: 'application/pdf',
    });

    await user.upload(versionInput, v2Pdf);

    expect(postSpy).toHaveBeenCalledWith(
      `/documents/${DOC_1.id}/versions`,
      expect.any(FormData),
      expect.any(Object)
    );
    expect(await screen.findByText('Version History (2)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Download v2' })).toBeInTheDocument();
  });
});
