import React, { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Upload } from 'lucide-react';
import { UploadOutcome, useAppStore } from '../../store/useAppStore';

interface UploadDropzoneProps {
  compact?: boolean;
  targetDocumentId?: string;
  onUploadComplete?: (outcomes: UploadOutcome[]) => void;
}

export const UploadDropzone: React.FC<UploadDropzoneProps> = ({
  compact = false,
  targetDocumentId,
  onUploadComplete,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const uploadFiles = useAppStore((s) => s.uploadFiles);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [progressByFile, setProgressByFile] = useState<Record<string, number>>({});
  const [outcomes, setOutcomes] = useState<UploadOutcome[]>([]);

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const files = targetDocumentId ? [fileList[0]] : Array.from(fileList);

    const initialProgress: Record<string, number> = {};
    for (const file of files) {
      initialProgress[file.name] = 5;
    }

    setIsUploading(true);
    setOutcomes([]);
    setProgressByFile(initialProgress);

    const results = await uploadFiles(files, {
      targetDocumentId,
      onFileProgress: (filename, percent) => {
        setProgressByFile((prev) => ({ ...prev, [filename]: percent }));
      },
    });

    setOutcomes(results);
    setIsUploading(false);
    setProgressByFile({});
    if (inputRef.current) {
      inputRef.current.value = '';
    }
    onUploadComplete?.(results);
  };

  const progressEntries = Object.entries(progressByFile);

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        className={`rounded-xl border border-dashed transition-colors ${
          isDragging
            ? 'border-blue-600 bg-blue-50/60'
            : 'border-slate-300 bg-white hover:border-slate-400'
        } ${compact ? 'p-5' : 'p-8'}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple={!targetDocumentId}
          accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
          onChange={(e) => void handleFiles(e.target.files)}
          className="sr-only"
          aria-label={
            targetDocumentId
              ? 'Upload a new version (PDF, DOCX, or TXT)'
              : 'Upload PDF, DOCX, or TXT documents'
          }
        />

        <div className="flex flex-col items-center text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-900">
            {isUploading
              ? 'Validating content and uploading...'
              : targetDocumentId
                ? 'Drop a replacement PDF, DOCX, or TXT file to create a new version'
                : 'Drop PDF, DOCX, or TXT files here'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {targetDocumentId
              ? 'Previous versions remain preserved · Max 25 MB'
              : 'Multi-file upload · Max 25 MB per file · Server-side magic-byte & SHA-256 checks'}
          </p>
          <button
            type="button"
            disabled={isUploading}
            onClick={() => inputRef.current?.click()}
            className="mt-4 inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {targetDocumentId ? 'Select New Version File' : 'Select Documents'}
          </button>
        </div>
      </div>

      {isUploading && progressEntries.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-2.5">
          {progressEntries.map(([filename, pct]) => (
            <div key={filename} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="truncate font-medium text-slate-800">{filename}</span>
                <span className="font-mono text-slate-600 tabular-nums">{pct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  role="progressbar"
                  aria-label={`Upload progress for ${filename}`}
                  aria-valuenow={pct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-full bg-blue-700 transition-all duration-150"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {outcomes.length > 0 && (
        <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
          {outcomes.map((item, idx) => (
            <div
              key={`${item.filename}-${idx}`}
              className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
            >
              <div className="flex items-center gap-2 min-w-0">
                {item.accepted ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="h-4 w-4 text-red-700 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate font-medium text-slate-900">{item.filename}</span>
              </div>
              <span className={item.accepted ? 'text-emerald-700 shrink-0' : 'text-red-700 text-right'}>
                {item.accepted
                  ? item.sourceMode === 'backend'
                    ? `Uploaded (${item.document?.status ?? 'UPLOADED'})`
                    : `Uploaded locally (${item.document?.status ?? 'UPLOADED'})`
                  : item.reason}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
