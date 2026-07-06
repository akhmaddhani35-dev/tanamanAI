const express = require("express");
const multer = require("multer");
const { identifyPlant } = require("../controllers/plantController");

const router = express.Router();

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("FORMAT_FILE_TIDAK_VALID"));
    }

    return cb(null, true);
  }
});

router.post("/identify", upload.single("plantImage"), identifyPlant);

module.exports = router;
