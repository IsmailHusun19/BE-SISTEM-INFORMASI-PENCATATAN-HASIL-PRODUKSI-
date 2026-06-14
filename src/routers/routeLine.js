import express from "express";
import { prisma } from "../config/database.js";
import { auth } from "../middlewares/auth.js";

const router = express.Router();

// Create Line
router.post("/", auth, async (req, res) => {
  try {
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({ message: "Nama line wajib diisi" });
    }

    // cek duplikasi nama line
    const existing = await prisma.line.findUnique({
      where: { name },
    });

    if (existing) {
      return res.status(400).json({
        message: "Nama line sudah terdaftar",
      });
    }

    const line = await prisma.line.create({
      data: { name },
      select: { id: true, name: true, createdAt: true },
    });

    res.status(201).json({
      message: "Line berhasil dibuat",
      data: line,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all Line
router.get("/", auth, async (req, res) => {
  try {
    const lines = await prisma.line.findMany({
      select: { id: true, name: true, createdAt: true },
    });

    res.json({ message: "success", data: lines });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get Line by ID
router.get("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;

    const line = await prisma.line.findUnique({
      where: { id: parseInt(id) },
      select: { id: true, name: true, createdAt: true },
    });

    if (!line) return res.status(404).json({ message: "Line tidak ditemukan" });

    res.json({ message: "success", data: line });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Update Line
router.put("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { name } = req.body;

    if (!name) {
      return res.status(400).json({ message: "Nama line wajib diisi" });
    }

    // ambil data line yang sedang diedit
    const currentLine = await prisma.line.findUnique({
      where: { id: parseInt(id) },
    });

    if (!currentLine) {
      return res.status(404).json({ message: "Line tidak ditemukan" });
    }

    // kalau nama berubah → cek duplikasi
    if (name !== currentLine.name) {
      const existing = await prisma.line.findUnique({
        where: { name },
      });

      if (existing) {
        return res.status(400).json({
          message: "Nama line sudah digunakan",
        });
      }
    }

    const line = await prisma.line.update({
      where: { id: parseInt(id) },
      data: { name },
      select: { id: true, name: true, createdAt: true },
    });

    res.json({
      message: "Line berhasil diperbarui",
      data: line,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete Line
router.delete("/:id", auth, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (isNaN(id)) {
      return res.status(400).json({ message: "ID tidak valid" });
    }

    // ambil semua produksi di line ini
    const produksis = await prisma.monitoring_produksi.findMany({
      where: { lineId: id },
      select: { id: true },
    });

    const produksiIds = produksis.map(p => p.id);

    await prisma.$transaction([
      // 1️⃣ hapus monitoring mesin (gambar ikut cascade)
      prisma.monitoring_mesin.deleteMany({
        where: {
          idProduksi: { in: produksiIds },
        },
      }),

      // 2️⃣ hapus produksi
      prisma.monitoring_produksi.deleteMany({
        where: { lineId: id },
      }),

      // 3️⃣ hapus line
      prisma.line.delete({
        where: { id },
      }),
    ]);

    res.json({ message: "Line dan seluruh data produksi berhasil dihapus" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});


export default router;
