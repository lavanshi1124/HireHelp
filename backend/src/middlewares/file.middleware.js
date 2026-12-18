
const multer = require("multer");

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 3 * 1024 * 1024,
        files: 1
    },

    fileFilter: (req, file, callback) => {

        const isPdf =
            /\.pdf$/i.test(file.originalname) &&
            (
                file.mimetype === "application/pdf" ||
                file.mimetype === "application/octet-stream" ||
                !file.mimetype
            );

        if (!isPdf) {
            return callback(
                new Error("Only PDF resume files are supported.")
            );
        }

        callback(null, true);
    }
});

module.exports = upload;