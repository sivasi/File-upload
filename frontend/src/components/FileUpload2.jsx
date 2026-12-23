import { useState, useRef } from 'react';
import axios from 'axios';

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB

function FileUpload2() {
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [progress, setProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  const fileInputRef = useRef(null);
  const toastTimerRef = useRef(null);

  const showToast = (msg, isError = true) => {
    clearTimeout(toastTimerRef.current);
    if (isError) {
      setSuccess(null);
      setError(msg);
    } else {
      setError(null);
      setSuccess(msg);
    }
    toastTimerRef.current = setTimeout(() => {
      setError(null);
      setSuccess(null);
    }, 3000);
  };

  const handleClick = async () => {
    if (!file) {
      showToast('Please select a file first');
      return;
    }

    setIsUploading(true);
    setProgress(0);
    setError(null);
    setSuccess(null);

    try {
      const response = await axios.post('http://localhost:5000/api/file', file, {
        headers: {
          // Fallback to 'text/csv' because Windows browsers often leave file.type empty for CSVs
          'Content-Type': file.type || 'text/csv',
          'X-File-Name': encodeURIComponent(file.name),
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(percent);
          }
        },
      });

      showToast(response.data?.message || 'File uploaded successfully', false);
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      // Extract the custom error message from your Express JSON response
      const serverMessage = err.response?.data?.message || err.message || 'Upload failed';
      showToast(serverMessage, true);
    } finally {
      setIsUploading(false);
    }
  };

  const handleInput = (e) => {
    const selectedFile = e.target.files[0];
    if (!selectedFile) return;

    const ext = selectedFile.name.split('.').pop().toLowerCase();
    if (ext !== 'csv') {
      showToast('Only CSV files are allowed');
      e.target.value = '';
      return;
    }

    if (selectedFile.size > MAX_FILE_SIZE) {
      showToast('File size must be under 100 MB');
      e.target.value = '';
      return;
    }

    setFile(selectedFile);
    setProgress(0);
    setError(null);
    setSuccess(null);
  };

  return (
    <div>
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        onChange={handleInput}
        disabled={isUploading}
      />

      {file && (
        <div className="selected-file">
          <div>File Name: {file.name}</div>
          <div>File Size: {(file.size / (1024 * 1024)).toFixed(2)} MB</div>
        </div>
      )}

      <button disabled={isUploading || !file} onClick={handleClick}>
        {isUploading ? `Uploading (${progress}%)...` : 'Upload file'}
      </button>

      {isUploading && (
        <div>
          <progress value={progress} max={100} /> {progress}%
        </div>
      )}

      {error && <p style={{ color: 'red' }}>{error}</p>}
      {success && <p style={{ color: 'green' }}>{success}</p>}
    </div>
  );
}

export default FileUpload2;
