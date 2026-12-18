const express = require('express');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');

const cors = require('cors');


const app = express();

const fileName = 'aditya.csv';

app.use(cors());
app.use(express.json());


app.post('/api/file', (req, res) => {
    let fileName = req.headers["x-file-name"];
    const allowedMimes = ['text/csv'];

    console.log('checking file extension and content type', fileName, req.headers["Content-Type"]);

    if(!allowedMimes.includes(req.headers['content-type']) || fileName.split('.').pop() != 'csv'){
        return res.status(415).json({
            success: false,
            message: `Only ${allowedMimes.join(',')} file type is allowed`,
        });
    }

    console.log('creating write stream');

    const destination = path.join(__dirname, 'uploads', fileName)
    const writeStream = fs.createWriteStream(destination);

    // readable stream firing close event
    req.on('aborted', () => {
        writeStream.destroy();
        fs.unlink(destination, () => {});
    });

    req.pipe(writeStream);

    console.log('created the pipe from req(readStream) to writestream', destination);

    writeStream.on('finish', () => {
        res.status(200).json({
            message: 'File Uploaded',
        });
    });

    writeStream.on('error', () => {
        res.status(500).json({
            message: 'Server error while uploading',
        });
    });
    
});


app.use((err, req, res, next) => {

    return res.status(500).json({
        success: false,
        message: 'Internal server error',
    });

});

const port = 5000;

app.listen(port, () => {
    console.log(`Listening on port ${port}`);
});