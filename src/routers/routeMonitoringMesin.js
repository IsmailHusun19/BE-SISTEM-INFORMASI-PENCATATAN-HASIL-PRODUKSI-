import express from "express";
import { prisma } from "../config/database.js";
import { auth } from "../middlewares/auth.js";
import multer from "multer";
import fs from "fs";

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = "./uploads/monitoring_mesin";
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueName = Date.now() + "-" + file.originalname;
    cb(null, uniqueName);
  },
});
const upload = multer({ storage });

// Create Monitoring Mesin with gambar
router.post("/", auth, upload.array("gambar", 5), async (req, res) => {
  try {
    const {
      idProduksi,
      mesinId,
      catatan,
      status,
      jenisKerusakan,
      kerusakan_lainnya,
      downtime,
    } = req.body;
    const produksiId = parseInt(idProduksi);
    if (isNaN(produksiId)) {
      return res.status(400).json({ message: "idProduksi tidak valid" });
    }

    const mesinIdInt = parseInt(mesinId);
    if (isNaN(mesinIdInt)) {
      return res.status(400).json({ message: "mesinId tidak valid" });
    }

    const downtimeInt = parseInt(downtime) || 0;

    const statusAkhir = status === "NORMAL";
    const monitoring = await prisma.monitoring_mesin.create({
      data: {
        idProduksi: produksiId,
        userId: req.user.id,
        mesinId: mesinIdInt,         
        status,
        jenisKerusakan: status === "NORMAL" ? null : jenisKerusakan,
        kerusakan_lainnya:
          status === "NORMAL" || jenisKerusakan !== "LAINNYA"
            ? null
            : kerusakan_lainnya,
        downtime: downtimeInt,
        catatan,
        statusAkhir,
        gambar: {
          create: (req.files || []).map((file) => ({
            url: `/uploads/monitoring_mesin/${file.filename}`,
          })),
        },
      },
      include: {
        user: {
          select: { id: true, name: true, role: true },
        },
        mesin: true,
        gambar: true,
      },
    });
    res.status(201).json({
      message: "Monitoring mesin berhasil dibuat",
      data: monitoring,
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

// Update
router.put("/:id", auth, upload.array("gambar", 5), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      catatan,
      status,
      jenisKerusakan,
      kerusakan_lainnya,
      downtime,
      catatanAkhir,
      tindakanPerbaikan,
      sparePart,
      penyebabKerusakan,
    } = req.body;

    const existing = await prisma.monitoring_mesin.findUnique({
      where: { id: parseInt(id) },
      include: { gambar: true },
    });

    if (!existing) {
      return res.status(404).json({ message: "Data tidak ditemukan" });
    }

    const statusAkhir = status === "NORMAL";

    const dataToUpdate = {
      catatan,
      status,

      jenisKerusakan: status === "NORMAL" ? null : jenisKerusakan,

      kerusakan_lainnya:
        status === "NORMAL" || jenisKerusakan !== "LAINNYA"
          ? null
          : kerusakan_lainnya,

      downtime: parseInt(downtime) || 0,
      statusAkhir,
      catatanAkhir: null,

      // 🔹 hapus data perbaikan jika NORMAL
      TindakanPerbaikan: status === "NORMAL" ? null : tindakanPerbaikan || null,
      SparePart: status === "NORMAL" ? null : sparePart || null,
      PenyebabKerusakan:
        status === "NORMAL" ? null : penyebabKerusakan || null,
    };

    if (req.files?.length) {
      dataToUpdate.gambar = {
        deleteMany: {},
        create: req.files.map((file) => ({
          url: `/uploads/monitoring_mesin/${file.filename}`,
        })),
      };
    }

    const updated = await prisma.monitoring_mesin.update({
      where: { id: parseInt(id) },
      data: dataToUpdate,
      include: {
        user: { select: { id: true, name: true, role: true } },
        mesin: true,
        gambar: true,
      },
    });

    res.json({
      message: "Monitoring mesin berhasil diperbarui",
      data: updated,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Update downtime, statusAkhir, catatanAkhir dll
router.put("/:id/akhir", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const intId = parseInt(id);
    if (isNaN(intId)) {
      return res.status(400).json({ message: "ID harus angka" });
    }

    const {
      downtime,
      statusAkhir,
      catatanAkhir,
      tindakanPerbaikan,
      sparePart,
      penyebabKerusakan,
    } = req.body;

    const existing = await prisma.monitoring_mesin.findUnique({
      where: { id: intId },
    });

    if (!existing) {
      return res.status(404).json({ message: "Data tidak ditemukan" });
    }

    const updated = await prisma.monitoring_mesin.update({
      where: { id: intId },
      data: {
        downtime: downtime ? parseInt(downtime) : existing.downtime,
        statusAkhir: statusAkhir ?? existing.statusAkhir,
        catatanAkhir: catatanAkhir ?? existing.catatanAkhir,
        TindakanPerbaikan:
          tindakanPerbaikan ?? existing.TindakanPerbaikan,
        SparePart: sparePart ?? existing.SparePart,
        PenyebabKerusakan:
          penyebabKerusakan ?? existing.PenyebabKerusakan,

        // ⬇️ otomatis set jam normal setiap update di endpoint ini
        jamNormal: new Date(),
      },
    });

    res.json({
      message: "Status akhir berhasil diperbarui",
      data: updated,
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

// Get All Monitoring Mesin (Role Based)
router.get("/", auth, async (req, res) => {
  try {
    const { role, id: userId } = req.user;

    let whereCondition = {};

    // Jika role OPEA → hanya data milik sendiri
    if (role === "OPERATOR_PRODUKSI") {
      whereCondition.userId = userId;
    }

    // Jika ADMIN atau UNIT_HEAD → boleh lihat semua (tanpa where)
    else if (role === "ADMIN" || role === "UNIT_HEAD") {
      whereCondition = {};
    }

    // Role lain tidak diizinkan
    else {
      return res.status(403).json({
        message: "Anda tidak memiliki akses untuk melihat data ini",
      });
    }

    const data = await prisma.monitoring_mesin.findMany({
      where: whereCondition,
      orderBy: { createdAt: "desc" },
      include: {
        produksi: {
          select: {
            id: true,
            konfrmasi: true,
            name: true,
            line: true,
            shift: true,
          },
        },
        user: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
        mesin: true,
        gambar: true,
      },
    });
    
    

    res.json({
      message: "Data monitoring mesin berhasil diambil",
      total: data.length,
      data,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get Monitoring Mesin by ID (Role Based)
router.get("/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      return res.status(400).json({ message: "ID tidak valid" });
    }

    const monitoring = await prisma.monitoring_mesin.findUnique({
      where: { id },
      include: {
        produksi: {
          include: {
            produk: true,
            line: true,
            shift: true,
          },
        },
        user: {
          select: { id: true, name: true, role: true },
        },
        mesin: true,
        gambar: true,
      },
    });

    if (!monitoring) {
      return res.status(404).json({ message: "Data tidak ditemukan" });
    }
    if (
      req.user.role === "OPERATOR_PRODUKSI" &&
      monitoring.userId !== req.user.id
    ) {
      return res.status(403).json({
        message: "Anda tidak memiliki akses ke data ini",
      });
    }

    res.json({
      message: "Berhasil mengambil detail monitoring mesin",
      data: monitoring,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get Monitoring Mesin by Produksi ID
router.get("/produksi/:produksiId", auth, async (req, res) => {
  try {
    const produksiId = parseInt(req.params.produksiId);

    if (isNaN(produksiId)) {
      return res.status(400).json({
        message: "Produksi ID tidak valid",
      });
    }

    const produksi = await prisma.monitoring_produksi.findUnique({
      where: { id: produksiId },
      include: {
        produk: true,
        line: true,
        shift: true,
        user: {
          select: { id: true, name: true, role: true },
        },
        monitoring_mesin: {
          include: {
            mesin: true,
            user: {
              select: { id: true, name: true, role: true },
            },
            gambar: true,
          },
          orderBy: {
            createdAt: "desc",
          },
        },
      },
    });

    if (!produksi) {
      return res.status(404).json({
        message: "Data produksi tidak ditemukan",
      });
    }

    /**
     * ROLE ACCESS
     * ADMIN & UNIT_HEAD  -> boleh lihat semua
     * selain itu         -> hanya monitoring_mesin miliknya
     */
    if (!["ADMIN", "UNIT_HEAD"].includes(req.user.role)) {
      produksi.monitoring_mesin = produksi.monitoring_mesin.filter(
        (item) => item.userId === req.user.id
      );

      // jika setelah difilter kosong → forbidden
      if (produksi.monitoring_mesin.length === 0) {
        return res.status(403).json({
          message: "Anda tidak memiliki akses ke data ini",
        });
      }
    }

    res.json({
      message: "Berhasil mengambil monitoring mesin berdasarkan produksi ID",
      data: produksi,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Terjadi kesalahan server",
    });
  }
});

// Delete
router.delete("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;

    // Cari dulu record
    const existing = await prisma.monitoring_mesin.findUnique({
      where: { id: parseInt(id) },
      include: { gambar: true },
    });

    if (!existing) return res.status(404).json({ message: "Data tidak ditemukan" });

    // Cek hak akses: ADMIN atau owner
    if (req.user.role !== "ADMIN" && existing.userId !== req.user.id) {
      return res.status(403).json({ message: "Tidak punya akses ke data ini" });
    }

    await prisma.monitoring_mesin_gambar.deleteMany({
      where: { monitoringMesinId: parseInt(id) },
    });

    await prisma.monitoring_mesin.delete({
      where: { id: parseInt(id) },
    });

    res.json({ message: "Monitoring mesin berhasil dihapus" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});




export default router;
