const express = require('express');
const multer = require("multer");
const cors = require('cors');


const app = express();

app.use(cors());
app.use(express.json());


// where and how to save
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, 'uploads/'),
    filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

// 2. File filter (validate file types)
const fileFilter = (req, file, cb) => {
    const allowedMimeTypes = ['text/csv'];

    console.log(file);

    if(allowedMimeTypes.includes(file.mimetype)){
        cb(null, true);
    }
    else{
        const err = new Error(`Only ${allowedMimeTypes.join(',')} files are allowed`);
        err.statusCode = 415;
        cb(err, false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
      fileSize: 5 * 1024 * 1024, // 5 MB max per file
    },
});

app.post('/api/file', upload.single('file'), (req, res) => {
    console.log(req);

    res.status(200).json({
        message: 'Endpoint is working',
    });
});


app.use((err, req, res, next) => {
    if(err instanceof multer.MulterError){
        return res.status(err?.statusCode || 500).json({
            success: 'false',
            message: err.message,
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