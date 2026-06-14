import express from "express";
import { prisma } from "../config/database.js";
import { auth } from "../middlewares/auth.js";

const router = express.Router();

// Create Mesin
router.post("/", auth, async (req, res) => {
  try {
    const { nomorMesin, name, deskripsi } = req.body;

    if (!nomorMesin || !name || !deskripsi) {
      return res.status(400).json({
        message: "nomorMesin, nama mesin, dan deskripsi wajib diisi",
      });
    }

    // cek duplikasi nomor mesin
    const existing = await prisma.mesin.findUnique({
      where: { nomorMesin },
    });

    if (existing) {
      return res.status(400).json({
        message: "Nomor mesin sudah terdaftar",
      });
    }

    const mesin = await prisma.mesin.create({
      data: {
        nomorMesin,
        name,
        deskripsi,
      },
      select: {
        id: true,
        nomorMesin: true,
        name: true,
        deskripsi: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      message: "Mesin berhasil dibuat",
      data: mesin,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Get all Mesin
router.get("/", auth, async (req, res) => {
  try {
    const mesins = await prisma.mesin.findMany({
      select: { id: true, name: true, deskripsi: true, nomorMesin: true, kondisi: true, createdAt: true },
    });

    res.json({ message: "success", data: mesins });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get Mesin by ID
router.get("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const mesin = await prisma.mesin.findUnique({
      where: { id: parseInt(id) },
      select: { id: true, name: true, nomorMesin: true, deskripsi: true, createdAt: true },
    });

    if (!mesin) return res.status(404).json({ message: "Mesin tidak ditemukan" });

    res.json({ message: "success", data: mesin });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Update Mesin
router.put("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, nomorMesin, deskripsi, kondisi } = req.body;

    const mesinId = parseInt(id);

    // Ambil data mesin lama dulu
    const oldMesin = await prisma.mesin.findUnique({
      where: { id: mesinId },
    });

    if (!oldMesin) {
      return res.status(404).json({ message: "Mesin tidak ditemukan" });
    }

    // Jika name dikirim dan berbeda, cek apakah sudah ada di mesin lain
    if (name && name !== oldMesin.name) {
      const existing = await prisma.mesin.findFirst({
        where: {
          name,
          NOT: { id: mesinId },
        },
      });
      if (existing) {
        return res
          .status(400)
          .json({ message: "Nama mesin sudah digunakan, gunakan nama lain." });
      }
    }

    // Update mesin, hanya update field yang dikirim
    const mesin = await prisma.mesin.update({
      where: { id: mesinId },
      data: {
        name: name !== undefined ? name : oldMesin.name,
        nomorMesin: nomorMesin !== undefined ? nomorMesin : oldMesin.nomorMesin,
        deskripsi: deskripsi !== undefined ? deskripsi : oldMesin.deskripsi,
        kondisi: kondisi !== undefined ? Boolean(kondisi) : oldMesin.kondisi,
      },
      select: {
        id: true,
        name: true,
        nomorMesin: true,
        deskripsi: true,
        kondisi: true,
        createdAt: true,
      },
    });

    res.json({ message: "Mesin berhasil diperbarui", data: mesin });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

// Delete Mesin
router.delete("/:id", auth, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (isNaN(id)) {
      return res.status(400).json({ message: "ID tidak valid" });
    }

    await prisma.$transaction([
      // 1️⃣ hapus monitoring mesin (gambar ikut cascade)
      prisma.monitoring_mesin.deleteMany({
        where: { mesinId: id },
      }),

      // 2️⃣ hapus mesin
      prisma.mesin.delete({
        where: { id },
      }),
    ]);

    res.json({ message: "Mesin dan seluruh data monitoring berhasil dihapus" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});


export default router;
