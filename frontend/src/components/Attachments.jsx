import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, apiBlob, apiUpload } from '../api';

const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED = /\.(png|jpe?g|gif|webp|pdf|txt)$/i;

const isImage = (file) => file.mime_type.startsWith('image/');
const fileLabel = (file) => file.filename.split('.').pop().toUpperCase();
const formatSize = (bytes) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// Files need the auth header, so they are downloaded first and shown from a temporary URL
function useFileUrl(id, enabled = true) {
  const [url, setUrl] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    let objectUrl = null;

    apiBlob(`/attachments/${id}/file`)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [id, enabled]);

  return { url, failed };
}

function Thumbnail({ file }) {
  const image = isImage(file);
  const { url } = useFileUrl(file.id, image);

  if (image && url) {
    return <img src={url} alt="" className="h-12 w-12 shrink-0 rounded-md object-cover" />;
  }
  return (
    <span className="h-12 w-12 shrink-0 rounded-md bg-slate-100 text-slate-500 text-[10px] font-bold flex items-center justify-center">
      {fileLabel(file)}
    </span>
  );
}

function Preview({ file, onClose }) {
  const { url, failed } = useFileUrl(file.id);

  // Escape closes only the preview, not the task editor behind it
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        className="w-full max-w-3xl max-h-[90vh] bg-white rounded-2xl p-4 flex flex-col gap-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <span className="flex-1 truncate text-sm font-medium text-slate-800">{file.filename}</span>
          {url && (
            <a
              href={url}
              download={file.filename}
              className="text-sm text-emerald-600 hover:underline"
            >
              Download
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-700 text-2xl leading-none"
            title="Close"
          >
            &times;
          </button>
        </div>

        {failed && <p className="text-sm text-red-600">Could not load the file.</p>}
        {!failed && !url && <p className="text-sm text-slate-400">Loading...</p>}
        {url && isImage(file) && (
          <img src={url} alt={file.filename} className="min-h-0 max-h-[75vh] object-contain" />
        )}
        {url && !isImage(file) && (
          <iframe
            src={url}
            title={file.filename}
            className="w-full h-[75vh] rounded-lg border border-slate-200"
            style={{ backgroundColor: '#fff' }}
          />
        )}
      </div>
    </div>,
    document.body
  );
}

export default function Attachments({ taskId, onChanged, readOnly = false }) {
  const [files, setFiles] = useState([]);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);
  const closePreview = useCallback(() => setPreview(null), []);

  const load = useCallback(async () => {
    try {
      const data = await api(`/attachments?task_id=${taskId}`);
      setFiles(data.attachments);
    } catch (err) {
      setError(err.message);
    }
  }, [taskId]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleUpload(e) {
    const selected = [...e.target.files];
    e.target.value = ''; // allows choosing the same file again
    if (selected.length === 0) return;

    setUploading(true);
    setError(null);
    const problems = [];

    for (const file of selected) {
      if (!ALLOWED.test(file.name)) {
        problems.push(`${file.name}: file type is not allowed`);
      } else if (file.size > MAX_SIZE) {
        problems.push(`${file.name}: larger than 5 MB`);
      } else {
        try {
          const query = `task_id=${taskId}&filename=${encodeURIComponent(file.name)}`;
          await apiUpload(`/attachments?${query}`, file);
        } catch (err) {
          problems.push(`${file.name}: ${err.message}`);
        }
      }
    }

    await load();
    setUploading(false);
    if (problems.length > 0) setError(problems.join('. '));
    onChanged?.();
  }

  async function handleDelete(file) {
    if (!window.confirm(`Delete attachment "${file.filename}"?`)) return;
    try {
      await api(`/attachments/${file.id}`, { method: 'DELETE' });
      setError(null);
      await load();
      onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-2">
      {error && <div className="rounded-lg bg-red-50 text-red-700 text-sm px-3 py-2">{error}</div>}

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex items-center gap-2 rounded-lg border border-slate-200 p-2"
            >
              <button
                type="button"
                onClick={() => setPreview(file)}
                className="flex-1 min-w-0 flex items-center gap-3 text-left"
                title="Open"
              >
                <Thumbnail file={file} />
                <span className="min-w-0">
                  <span className="block truncate text-sm text-slate-700">{file.filename}</span>
                  <span className="block text-xs text-slate-400">{formatSize(file.size)}</span>
                </span>
              </button>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => handleDelete(file)}
                  className="text-slate-300 hover:text-red-500 text-lg leading-none"
                  title="Delete attachment"
                >
                  &times;
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {!readOnly && (
        <label className="inline-block cursor-pointer rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50">
          {uploading ? 'Uploading...' : '+ Add file'}
          <input
            type="file"
            multiple
            accept=".png,.jpg,.jpeg,.gif,.webp,.pdf,.txt"
            onChange={handleUpload}
            disabled={uploading}
            className="hidden"
          />
        </label>
      )}

      {preview && <Preview key={preview.id} file={preview} onClose={closePreview} />}
    </div>
  );
}