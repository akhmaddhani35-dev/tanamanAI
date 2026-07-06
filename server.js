const express = require("express");
const path = require("path");
require("dotenv").config({
  path: path.join(__dirname, ".env"),
  override: true
});

const plantRoutes = require("./routes/plantRoutes");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/api", plantRoutes);

app.use((err, req, res, next) => {
  if (err.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({ message: "Ukuran gambar maksimal 5MB." });
  }

  if (err.message === "FORMAT_FILE_TIDAK_VALID") {
    return res.status(400).json({ message: "Format file harus JPG, JPEG, PNG, atau WEBP." });
  }

  if (err.status || err.code || err.type) {
    console.error("[Server] Error detail", {
      message: err.message,
      status: err.status,
      code: err.code,
      type: err.type
    });

    return res.status(err.status || 500).json({
      message: err.message || "Terjadi kesalahan saat memproses request."
    });
  }

  console.error(err);
  return res.status(500).json({ message: "Terjadi kesalahan pada server." });
});

app.listen(PORT, () => {
  console.log(`Server berjalan di http://localhost:${PORT}`);
});
