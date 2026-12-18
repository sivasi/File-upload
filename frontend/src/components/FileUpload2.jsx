import { useState } from 'react';
import axios from 'axios';

function FileUpload2() {
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  console.log(file);

  const toast = (err) => {
    setError(err);
    setTimeout(() => setError(null), 3000);
  };

  const handleClick = async () => {
    if (!file) {
      toast('Please select a file first');
      return;
    }

    setIsUploading(true);
    setProgress(0);

    try {
      await axios.post('http://localhost:5000/api/file', file, {
        headers: {
            "Content-Type": file.type || 'application/octet-stream',
            "X-File-Name": encodeURIComponent(file.name),
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(percent);
          }
        },
      });
    } catch (err) {
      toast(err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleInput = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    const ext = selectedFile.name.split('.').pop().toLowerCase();
    if (ext !== 'csv') {
      toast('Only CSV files are allowed');
      e.target.value = '';
      return;
    }

    const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
    if (selectedFile.size > MAX_FILE_SIZE) {
      toast(`File size must be under 100 MB`);
      e.target.value = '';
      return;
    }

    setFile(selectedFile);
    setProgress(0);
  };

  return (
    <div>
      <input type="file" accept=".csv,text/csv" onChange={handleInput} />

      {file && (
        <div className="selected-file">
          <div>File Name: {file.name}</div>
          <div>File Size: {(file.size / (1024 * 1024)).toFixed(2)} MB</div>
        </div>
      )}

      <button disabled={isUploading} onClick={handleClick}>
        {isUploading ? `Uploading (${progress}%)...` : 'Upload file'}
      </button>

      {isUploading && (
        <div>
          <progress value={progress} max={100} /> {progress}%
        </div>
      )}

      {error && <p style={{ color: 'red' }}>{error}</p>}
    </div>
  );
}

export default FileUpload2;
