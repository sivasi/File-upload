const express = require('express');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const cors = require('cors');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');

const app = express();
const uploadDir = path.join(__dirname, 'uploads');
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 100 MB

fs.mkdirSync(uploadDir, { recursive: true });

app.use(cors());
app.use(express.json());

// Helper: Creates a Transform stream that aborts if total bytes exceed maxBytes
function createSizeLimiter(maxBytes) {
  let bytesReceived = 0;

  return new Transform({
    transform(chunk, encoding, callback) {
      bytesReceived += chunk.length;

      if (bytesReceived > maxBytes) {
        const err = new Error('File size limit exceeded');
        err.code = 'LIMIT_FILE_SIZE';
        return callback(err); // Aborts pipeline() immediately
      }

      callback(null, chunk);
    },
  });
}

app.post('/api/file', async (req, res) => {
  const rawFileName = req.headers['x-file-name'];
  const allowedMimes = ['text/csv'];

  if (typeof rawFileName !== 'string' || !rawFileName.trim()) {
    return res.status(400).json({
      success: false,
      message: 'Filename is required',
    });
  }

  let decodedFileName;
  try {
    decodedFileName = decodeURIComponent(rawFileName);
  } catch {
    return res.status(400).json({
      success: false,
      message: 'Invalid x-file-name encoding',
    });
  }

  const cleanedFileName = path.basename(decodedFileName);
  const extension = path.extname(cleanedFileName).toLowerCase();
  const contentType = req.headers['content-type'] || '';

  if (!allowedMimes.some((mime) => contentType.startsWith(mime)) || extension !== '.csv') {
    return res.status(415).json({
      success: false,
      message: `Only ${allowedMimes.join(', ')} file type is allowed`,
    });
  }

  // Layer 1: Fast reject using Content-Length header before touching disk
  const contentLength = Number(req.headers['content-length']);
  if (!Number.isNaN(contentLength) && contentLength > MAX_FILE_SIZE) {
    return res.status(413).json({
      success: false,
      message: 'File size exceeds the 100 MB limit',
    });
  }

  const destination = path.join(uploadDir, cleanedFileName);
  const sizeLimiter = createSizeLimiter(MAX_FILE_SIZE);
  const writeStream = fs.createWriteStream(destination);

  try {
    // Layer 2: Count actual bytes streaming through the pipe
    await pipeline(req, sizeLimiter, writeStream);

    return res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
    });
  } catch (err) {
    // Delete partial file for any failure (size limit, abort, disk error)
    await fsp.unlink(destination).catch(() => {});

    if (err.code === 'LIMIT_FILE_SIZE') {
      if (!res.headersSent) {
        return res.status(413).json({
          success: false,
          message: 'File size exceeds the 100 MB limit',
        });
      }
      return;
    }

    if (err.code === 'ERR_STREAM_PREMATURE_CLOSE') {
      console.warn('Client aborted upload:', cleanedFileName);
      return;
    }

    console.error('Upload error:', err);
    if (!res.headersSent) {
      return res.status(500).json({
        success: false,
        message: 'Internal server error',
      });
    }
  }
});

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  if (!res.headersSent) {
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
  }
});

const port = 5000;
app.listen(port, () => {
  console.log(`Listening on port ${port}`);
});
