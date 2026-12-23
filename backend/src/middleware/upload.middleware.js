const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");

// Private server-side storage folder — NOT served via express.static()
const PRIVATE_UPLOAD_DIR = path.resolve(__dirname, "../../storage/private");
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Map([
  ["application/pdf", ".pdf"],
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
]);

const ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png"]);

// Ensure private storage directory exists
if (!fs.existsSync(PRIVATE_UPLOAD_DIR)) {
  fs.mkdirSync(PRIVATE_UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, PRIVATE_UPLOAD_DIR);
  },
  filename(_req, file, cb) {
    // Use random UUID filename to prevent path traversal or name collisions
    const ext = ALLOWED_MIME_TYPES.get(file.mimetype) || ".bin";
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  const ext = path.extname(file.originalname || "").toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
    const err = new Error(
      "Only PDF, JPG, and PNG files are allowed."
    );
    err.statusCode = 400;
    return cb(err, false);
  }
  return cb(null, true);
}

const uploadDocument = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

module.exports = {
  uploadDocument,
  PRIVATE_UPLOAD_DIR,
  MAX_FILE_SIZE_BYTES,
};
