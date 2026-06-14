import express from "express";
import { prisma } from "../config/database.js";
import { auth } from "../middlewares/auth.js";

const router = express.Router();

// Create Produk
router.post("/", auth, async (req, res) => {
  try {
    const { name, deskripsi } = req.body;

    // cek apakah name sudah ada
    const existingProduk = await prisma.produk.findUnique({
      where: { name },
    });

    if (existingProduk) {
      return res.status(400).json({
        message: "Nama produk sudah terdaftar",
      });
    }

    const produk = await prisma.produk.create({
      data: { name, deskripsi },
      select: {
        id: true,
        name: true,
        deskripsi: true,
        createdAt: true,
      },
    });

    res.status(200).json({
      message: "Produk berhasil dibuat",
      data: produk,
    });
  } catch (err) {
    res.status(500).json({
      message: "Terjadi kesalahan pada server",
    });
  }
});

// Get all Produk
router.get("/", auth, async (req, res) => {
  try {
    const produks = await prisma.produk.findMany({
      select: { id: true, name: true, deskripsi: true, createdAt: true },
    });

    res.json({ message: "success", data: produks });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get Produk by ID
router.get("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const produk = await prisma.produk.findUnique({
      where: { id: parseInt(id) },
      select: { id: true, name: true, deskripsi: true, createdAt: true },
    });

    if (!produk) return res.status(404).json({ message: "Produk tidak ditemukan" });

    res.json({ message: "success", data: produk });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

router.put("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, deskripsi } = req.body;

    // cek nama dipakai produk lain (kecuali dirinya sendiri)
    const existingProduk = await prisma.produk.findFirst({
      where: {
        name,
        NOT: { id: parseInt(id) },
      },
    });

    if (existingProduk) {
      return res.status(400).json({
        message: "Nama produk sudah digunakan produk lain",
      });
    }

    const produk = await prisma.produk.update({
      where: { id: parseInt(id) },
      data: { name, deskripsi },
      select: { id: true, name: true, deskripsi: true, createdAt: true },
    });

    res.json({
      message: "Produk berhasil diperbarui",
      data: produk,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Delete Produk
router.delete("/:id", auth, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (isNaN(id)) {
      return res.status(400).json({ message: "ID tidak valid" });
    }

    // ambil semua produksi yang pakai produk ini
    const produksis = await prisma.monitoring_produksi.findMany({
      where: { produkId: id },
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

      // 2️⃣ hapus monitoring produksi
      prisma.monitoring_produksi.deleteMany({
        where: { produkId: id },
      }),

      // 3️⃣ hapus produk
      prisma.produk.delete({
        where: { id },
      }),
    ]);

    res.json({ message: "Produk dan seluruh data terkait berhasil dihapus" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

export default router;
