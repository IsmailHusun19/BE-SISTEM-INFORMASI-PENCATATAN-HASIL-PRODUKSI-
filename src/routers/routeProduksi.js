import express from "express";
import { prisma } from "../config/database.js";
import { auth } from "../middlewares/auth.js";

const router = express.Router();
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);



// Create QrCode
function generateQrCode(length = 6) {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let result = "";
  for (let i = 0; i < length; i++) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

// Create Monitoring Produksi
router.post("/", auth, async (req, res) => {
  try {
    const {
      name,
      produkId,
      lineId,
      shiftId,
      hasil,
      reject,
      target,
      catatan
    } = req.body;

    // generate qrCode unik
    let qrCode;
    do {
      qrCode = generateQrCode(6);
    } while (
      await prisma.monitoring_produksi.findFirst({
        where: { qrCode }
      })
    );

    const monitoring = await prisma.monitoring_produksi.create({
      data: {
        name,
        produkId,
        userId: req.user.id,
        lineId,
        shiftId,
        hasil,
        reject,
        target,
        catatan,
        qrCode,
      },
      select: {
        id: true,
        qrCode: true,
        name: true,
        produkId: true,
        userId: true,
        lineId: true,
        shiftId: true,
        hasil: true,
        reject: true,
        target: true,
        catatan: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      message: "Monitoring produksi berhasil dibuat",
      data: monitoring,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get all Monitoring Produksi (role-based)
router.get("/", auth, async (req, res) => {
    try {
      let monitorings;
  
      if (req.user.role === "ADMIN" || req.user.role === "OPERATOR_PRODUKSI" || req.user.role === "UNIT_HEAD") {
        monitorings = await prisma.monitoring_produksi.findMany({
          include: {
            produk: true,
            user: { select: { id: true, name: true, email: true, role: true } },
            line: true,
            shift: true,
          },
        });
      } else {
        monitorings = await prisma.monitoring_produksi.findMany({
          where: { userId: req.user.id },
          include: {
            produk: true,
            user: { select: { id: true, name: true, email: true, role: true } },
            line: true,
            shift: true,
          },
        });
      }
  
      res.json({ message: "success", data: monitorings });
    } catch (err) {
      res.status(400).json({ message: err.message });
    }
});

// Get All Monitoring Produksi by Product ID
router.get("/by-product/:productId", auth, async (req, res) => {
  try {
    const productId = parseInt(req.params.productId);

    if (isNaN(productId)) {
      return res.status(400).json({ message: "Product ID tidak valid" });
    }

    const data = await prisma.monitoring_produksi.findMany({
      where: {
        produkId: productId,   // SESUAI FIELD RELASI DI DB KAMU
      },
      orderBy: {
        createdAt: "desc",
      },
      include: {
        produk: true,
        user: { select: { id: true, name: true, email: true, role: true } },
        line: true,
        shift: true,
        monitoring_mesin: {
          include: {
            mesin: true,
          },
        },
      },
    });

    res.json({
      message: "success",
      total: data.length,
      data,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

// Cek Kondisi Mesin
router.get("/mesin-rusak", auth, async (req, res) => {
  try {
    const monitorings = await prisma.monitoring_produksi.findMany({
      where: {
        monitoring_mesin: {
          some: {
            statusAkhir: false, // 🔥 INI KUNCI UTAMA: MASIH RUSAK
          },
        },
      },
      include: {
        produk: true,
        user: { select: { id: true, name: true, email: true, role: true } },
        line: true,
        shift: true,

        // 🔥 HANYA TAMPILKAN KASUS MESIN YANG MASIH RUSAK
        monitoring_mesin: {
          where: {
            statusAkhir: false,
          },
          include: {
            mesin: true,
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    res.json({ message: "success", data: monitorings });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

// Get All DownTime
router.get("/down-time", auth, async (req, res) => {
  try {
    const monitorings = await prisma.monitoring_produksi.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        produk: true,
        user: { select: { id: true, name: true, email: true, role: true } },
        line: true,
        shift: true,

        // 🔥 ambil SEMUA mesin (tidak difilter)
        monitoring_mesin: {
          include: {
            mesin: true,
            user: { select: { id: true, name: true } },
          },
        },
      },
    });

    // 🔥 Tambahkan totalDowntime per produksi (SEMUA mesin)
    const hasil = monitorings.map((item) => {
      const totalDowntime = item.monitoring_mesin.reduce(
        (sum, mesin) => sum + (mesin.downtime || 0),
        0
      );

      return {
        ...item,
        totalDowntime,
      };
    });

    res.json({ message: "success", data: hasil });
  } catch (err) {
    console.error(err);
    res.status(400).json({ message: err.message });
  }
});

// Get Monitoring Produksi by ID
router.get("/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      return res.status(400).json({ message: "ID tidak valid" });
    }

    const monitoring = await prisma.monitoring_produksi.findUnique({
      where: { id },
      include: {
        produk: true,
        user: { select: { id: true, name: true, email: true, role: true } },
        line: true,
        shift: true,
      },
    });

    if (!monitoring) {
      return res.status(404).json({ message: "Monitoring produksi tidak ditemukan" });
    }

    res.json({ message: "success", data: monitoring });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get Monitoring Produksi by QR Code (include log mesin)
router.get("/qrcode/:qrCode", auth, async (req, res) => {
  try {
    const { qrCode } = req.params;

    if (!qrCode) {
      return res.status(400).json({
        message: "QR Code tidak valid",
      });
    }

    const produksi = await prisma.monitoring_produksi.findMany({
      where: {
        qrCode,
      },
      include: {
        produk: true,
        line: true,
        shift: true,
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
        monitoring_mesin: {
          include: {
            mesin: true,
            user: {
              select: {
                id: true,
                name: true,
              },
            },
            gambar: true,
          },
          orderBy: {
            createdAt: "asc",
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (!produksi || produksi.length === 0) {
      return res.status(404).json({
        message: "Data produksi dengan QR Code tersebut tidak ditemukan",
      });
    }

    const result = produksi.map((item) => ({
      ...item,
      cekJumlah: item.monitoring_mesin.length > 0,
    }));

    res.json({
      message: "success",
      data: result,
    });
  } catch (err) {
    console.error(err);
    res.status(400).json({
      message: err.message || "Terjadi kesalahan server",
    });
  }
});

// Update Monitoring Produksi
router.put("/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      return res.status(400).json({ message: "ID tidak valid" });
    }

    const {
      name,
      produkId,
      lineId,
      shiftId,
      hasil,
      reject,
      catatan,
      target,
      konfrmasi,
    } = req.body;

    const existing = await prisma.monitoring_produksi.findUnique({
      where: { id },
    });

    if (!existing) {
      return res.status(404).json({ message: "Data tidak ditemukan" });
    }

    const dataToUpdate = {};

    // === ADMIN & UNIT HEAD → HANYA BOLEH KONFIRMASI ===
    if (req.user.role === "ADMIN" || req.user.role === "UNIT_HEAD") {
      if (konfrmasi !== undefined) {
        dataToUpdate.konfrmasi = konfrmasi;
    
        dataToUpdate.unitHead = konfrmasi
          ? req.user.name
          : null;
      } else {
        return res.status(403).json({
          message: "Role ini hanya boleh mengubah konfirmasi",
        });
      }
    }
    

    // === ROLE LAIN → BOLEH EDIT SEMUA ===
    else {
      if (name !== undefined) dataToUpdate.name = name;
      if (produkId !== undefined) dataToUpdate.produkId = produkId;
      if (lineId !== undefined) dataToUpdate.lineId = lineId;
      if (shiftId !== undefined) dataToUpdate.shiftId = shiftId;
      if (hasil !== undefined) dataToUpdate.hasil = hasil;
      if (reject !== undefined) dataToUpdate.reject = reject;
      if (catatan !== undefined) dataToUpdate.catatan = catatan;
      if (target !== undefined) dataToUpdate.target = target;
    }

    const updated = await prisma.monitoring_produksi.update({
      where: { id },
      data: dataToUpdate,
    });

    res.json({
      message: "Monitoring produksi berhasil diperbarui",
      data: updated,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete Monitoring Produksi
router.delete("/:id", auth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);

    if (isNaN(id)) {
      return res.status(400).json({ message: "ID tidak valid" });
    }

    // 1️⃣ Ambil monitoring_mesin + gambar
    const monitoringMesin = await prisma.monitoring_mesin.findMany({
      where: { idProduksi: id },
      include: { gambar: true },
    });

    // 2️⃣ Ambil mesinId unik
    const mesinIds = [
      ...new Set(monitoringMesin.map(m => m.mesinId))
    ];

    // 3️⃣ Hapus file gambar
    for (const m of monitoringMesin) {
      for (const file of m.gambar) {
        const filePath = path.join(
          __dirname,
          "..",
          "public",
          file.url.replace(/^\//, "")
        );

        if (fs.existsSync(filePath)) {
          fs.unlinkSync(filePath);
        }
      }
    }

    // 4️⃣ TRANSACTION (aman)
    await prisma.$transaction([
      // hapus child (mesin)
      prisma.monitoring_mesin.deleteMany({
        where: { idProduksi: id },
      }),

      // reset kondisi mesin
      prisma.mesin.updateMany({
        where: {
          id: { in: mesinIds },
          kondisi: true,
        },
        data: {
          kondisi: false,
        },
      }),

      // hapus parent
      prisma.monitoring_produksi.delete({
        where: { id },
      }),
    ]);

    res.json({
      message: "Monitoring produksi dihapus & kondisi mesin direset",
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});




  
  
export default router;
