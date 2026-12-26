import { useState, useRef, useEffect } from 'react';
import axios from 'axios';

const CHUNK_SIZE = 1024*1024;

function FileUpload2() {
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('idle'); // idle | uploading | paused | completed | error

  // Refs persist across renders without triggering re-renders mid-loop
  const currentChunkRef = useRef(0);
  const fileIdRef = useRef('');
  const isPausedRef = useRef(false);
  const abortControllerRef = useRef(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    setFile(selectedFile);
    setProgress(0);
    setStatus('idle');
    currentChunkRef.current = 0;
    fileIdRef.current = `${Date.now()}-${selectedFile.name.replace(/\s+/g, '_')}`;
  };

  const uploadChunks = async () => {
    if (!file) return;

    setStatus('uploading');
    isPausedRef.current = false;
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);

    for (let i = currentChunkRef.current; i < totalChunks; i++) {
      if (isPausedRef.current) {
        setStatus('paused');
        return;
      }

      const start = i * CHUNK_SIZE;
      const end = Math.min(start + CHUNK_SIZE, file.size);
      const chunk = file.slice(start, end);

      const formData = new FormData();
      formData.append('chunk', chunk);
      formData.append('fileId', fileIdRef.current);
      formData.append('chunkIndex', i);
      formData.append('totalChunks', totalChunks);
      formData.append('fileName', file.name);

      abortControllerRef.current = new AbortController();

      try {
        await axios.post('http://localhost:5000/api/upload-chunk', formData, {
          signal: abortControllerRef.current.signal,
          onUploadProgress: (progressEvent) => {
            // Calculate smooth overall progress across all chunks
            const chunkProgress = progressEvent.loaded / progressEvent.total;
            const overallProgress = Math.round(((i + chunkProgress) / totalChunks) * 100);
            setProgress(overallProgress);
          },
        });

        currentChunkRef.current = i + 1;
      } catch (err) {
        if (axios.isCancel(err)) {
          setStatus('paused');
          return;
        }
        console.error('Upload error:', err);
        setStatus('error');
        return;
      }
    }

    setStatus('completed');
  };

  const handlePause = () => {
    isPausedRef.current = true;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort(); // Immediately cancel active network request
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: '2rem auto', fontFamily: 'sans-serif' }}>
      <h3>Resumable File Upload</h3>
      <input type="file" onChange={handleFileChange} disabled={status === 'uploading'} />

      {file && (
        <div style={{ marginTop: '1rem' }}>
          <progress value={progress} max="100" style={{ width: '100%' }} />
          <p>Progress: {progress}% ({status})</p>

          {status !== 'uploading' && status !== 'completed' && (
            <button onClick={uploadChunks}>
              {currentChunkRef.current > 0 ? 'Resume Upload' : 'Start Upload'}
            </button>
          )}

          {status === 'uploading' && (
            <button onClick={handlePause}>Pause Upload</button>
          )}
        </div>
      )}
    </div>
  );
}

export default FileUpload2;
