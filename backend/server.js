const express = require('express');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const cors = require('cors');
const { Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const multer = require('multer');

const app = express();
app.use(cors());

const UPLOAD_DIR = path.join(__dirname, 'uploads');
const TEMP_DIR = path.join(__dirname, 'temp');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });
fs.mkdirSync(TEMP_DIR, {recursive: true});

// configure multer to save chunk temp
const upload = multer({dest: TEMP_DIR});

app.post('/api/upload-chunk',  upload.single('chunk'), async (req, res, next) => {
  try{
    const {fileId, chunkIndex, totalChunks, fileName} = req.body;
    const chunkDir = path.join(TEMP_DIR, fileId);
    await fsp.mkdir(chunkDir, {recursive: true});

    //Move multer temp file chunks to predictable path
    const chunkPath = path.join(chunkDir, `Chunk-${chunkIndex}`);
    await fsp.rename(req.file.path, chunkPath);

    //check if all chunks have been uploaded
    const uploadedChunks = await fsp.readdir(chunkDir);

    if(uploadedChunks.length === Number(totalChunks)){
      const finalFilePath = path.join(UPLOAD_DIR, `${fileId}-${path.basename(fileName)}`);
      const writeStream = fs.createWriteStream(finalFilePath);


      for(let i = 0; i < Number(totalChunks); i++){
        const currentChunkIndex = path.join(chunkDir, `chunk-${i}`);
        const readStream = fs.createReadStream(currentChunkIndex);

        await pipeline(readStream, writeStream, {end: false});
      }

      writeStream.end();
      
      //cleanup temporary chunk folder
      await fsp.rm(chunkDir, {recursive: true, force: true});

      return res.status(200).json({status: 'completed', file: finalFilePath}); 
    }

    return res.status(200).json({status: 'chunk_uploaded', chunkIndex})
  }
  catch(err){
    next(err);
  }
});

app.use((err, req, res, next) => {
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


    return res.status(500).json({
      success: false,
      message: 'Internal server error',
    });
});

const port = 5000;
app.listen(port, () => {
  console.log(`Listening on port ${port}`);
});
