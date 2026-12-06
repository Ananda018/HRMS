import { useEffect, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { taskService } from '../../../services/taskService';

export function TaskReferencePhoto({ task, onClick }) {
  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let live = true;
    taskService
      .listImages(task.id)
      .then((res) => {
        if (live) setPhoto(res.data.images.find((image) => image.type === 'reference'));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [task.id]);
  return (
    <div className="classic-task-visuals">
      <button
        type="button"
        className="classic-task-thumb"
        onClick={onClick}
        aria-label={`View ${task.referenceImageCount} reference photos`}
      >
        {photo ? (
          <img src={photo.url} alt="Task reference" loading="lazy" />
        ) : (
          <ImagePlus size={24} />
        )}
        <span className="classic-task-thumb-count">{task.referenceImageCount}</span>
      </button>
      <span style={{ color: '#77827d', fontSize: 9, fontWeight: 650 }}>
        Reference photo{task.referenceImageCount === 1 ? '' : 's'}
      </span>
    </div>
  );
}

export function TaskPhotos({ files, onChange, required = false }) {
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState('');
  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach(URL.revokeObjectURL);
  }, [files]);
  return (
    <div>
      <label className="classic-static-pill task-file-label">
        <ImagePlus size={12} />
        {required ? 'Completion photos (required)' : 'Add photos'}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={(e) => {
            const added = [...files, ...e.target.files];
            e.target.value = '';
            if (
              added.length > 10 ||
              added.some(
                (file) =>
                  file.size > 8 * 1024 * 1024 ||
                  !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)
              )
            ) {
              setError('Choose up to 10 JPEG, PNG or WebP photos, each no larger than 8 MB.');
              return;
            }
            setError('');
            onChange(added);
          }}
        />
      </label>
      {error && (
        <p role="alert" className="task-error">
          {error}
        </p>
      )}
      <div className="task-photo-previews">
        {previews.map((url, index) => (
          <div key={url}>
            <img src={url} alt={`Selected photo ${index + 1}`} />
            <button
              type="button"
              aria-label={`Remove photo ${index + 1}`}
              onClick={() => onChange(files.filter((_, i) => i !== index))}
            >
              <X size={12} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
