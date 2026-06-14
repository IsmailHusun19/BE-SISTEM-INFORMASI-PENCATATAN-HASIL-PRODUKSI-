import express from "express";
import puppeteer from "puppeteer";
import { prisma } from "../config/database.js";
import { auth } from "../middlewares/auth.js";
import path from "path";

const router = express.Router();

// Route generate PDF lengkap
router.get("/qrcode/:qrCode/pdf", auth, async (req, res) => {
  try {
    const { qrCode } = req.params;

    if (!qrCode)
      return res.status(400).json({ message: "QR Code tidak valid" });

    const produksi = await prisma.monitoring_produksi.findMany({
      where: { qrCode },
      include: {
        produk: true,
        line: true,
        shift: true,
        user: { select: { id: true, name: true, role: true } },
        monitoring_mesin: {
          include: {
            mesin: true,
            user: { select: { id: true, name: true } },
            gambar: true,
          },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!produksi || produksi.length === 0) {
      return res.status(404).json({ message: "Data produksi tidak ditemukan" });
    }

    const tanggalCetak = new Date().toLocaleString();

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
      <meta charset="utf-8">
      <title>Detail Log Mesin</title>
      
      <style>
      body {
        font-family: Arial, Helvetica, sans-serif;
        font-size: 12px;
        color: #333;
        margin: 30px;
        background: #fff;
      }
      
      h1 {
        text-align: center;
        font-size: 22px;
        margin-bottom: 4px;
      }
      
      .subtitle {
        text-align: center;
        font-size: 11px;
        color: #666;
        margin-bottom: 20px;
      }
      
      .box {
        border: 1px solid #ddd;
        border-radius: 8px;
        padding: 15px;
        margin-bottom: 20px;
        background: #f9fafb;
      }
      
      .grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px 30px;
      }
      
      .label {
        font-weight: bold;
        color: #555;
      }
      
      /* ===== LOG MESIN ===== */
      .machine-box {
        border: 1px solid #ccc;
        border-radius: 8px;
        padding: 15px;
        margin-bottom: 15px;
        background: #fff;
        page-break-inside: avoid;
        break-inside: avoid;
      }
      
      .machine-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        font-weight: bold;
        margin-bottom: 8px;
        page-break-inside: auto;
        page-break-after: avoid;
      }
      
      .badge {
        padding: 4px 8px;
        font-size: 10px;
        border-radius: 6px;
        font-weight: bold;
      }
      
      .badge.NORMAL {
        background: #22c55e;
        color: #fff;
      }
      
      .badge.SEDANG {
        background: #facc15;
        color: #000;
      }
      
      .badge.PARAH {
        background: #ef4444;
        color: #fff;
      }
      
      .note {
        background: #f1f5f9;
        padding: 8px;
        border-radius: 6px;
        margin-top: 6px;
      }
      
      .note.success {
        background: #dcfce7;
        color: #166534;
      }
      
      .images {
        display: flex;
        gap: 8px;
        flex-wrap: wrap;
        margin-top: 8px;
      }
      
      .images img {
        width: 80px;
        height: 80px;
        object-fit: cover;
        border-radius: 6px;
        border: 1px solid #ccc;
      }
      
      .footer {
        text-align: center;
        font-size: 10px;
        color: #777;
        margin-top: 20px;
        border-top: 1px solid #ddd;
        padding-top: 8px;
      }
      .data-produksi {
        border: 1px solid #e5e7eb;
        border-radius: 8px;
        padding: 15px;
        margin-bottom: 20px;
        background: #ffffff;
      }
      
      .data-produksi-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 10px;
        
      }
      
      .data-produksi-header h3 {
        margin: 0;
        font-size: 14px;
        color: #1f2937;
      }
      
      .status-produksi {
        padding: 4px 12px;
        font-size: 11px;
        border-radius: 999px;
        font-weight: bold;
        white-space: nowrap;
      }
      
      .status-aktif {
        background: #dbeafe;
        color: #1e40af;
      }
      
      .status-selesai {
        background: #dcfce7;
        color: #166534;
      }

      /* ===== KOP SURAT ===== */
      .kop-surat {
        margin-bottom: 20px;
        font-size: 11px;
        color: #1f3c88;
      }
      
      .kop-top {
        display: flex;
        gap: 15px;
        margin-bottom: 6px;
      }
      
      .kop-logo {
        height: 45px;
      }
      
      .kop-title {
        font-size: 20px;
        font-weight: bold;
        letter-spacing: 1px;
        color: #1f3c88;
      }
      
      .kop-bottom {
        display: flex;
        justify-content: space-between;
        align-items: flex-start;
      }
      
      .kop-left {
        max-width: 60%;
        line-height: 1.4;
      }
      
      .kop-right {
        text-align: right;
        line-height: 1.4;
      }
      
      .kop-line {
        margin-top: 8px;
        border-bottom: 3px solid #1f3c88;
      }
      
      

      
      </style>
      </head>
      
      <body>
      
      ${produksi
        .map(
          (item, index) => `
      <div class="page">
      <div class="kop-surat">
  <!-- BARIS ATAS -->
  <div class="kop-top">
    <img
      src="https://www.mayoraindah.co.id/assets/frontend/images/logo.png"
      class="kop-logo"
    />
  </div>

  <!-- BARIS BAWAH -->
  <div class="kop-bottom">
    <div class="kop-left">
      PT. Mayora Indah Tbk / Jayanti<br>
      Jl. Pantura, Sumur Bandung, Kec. Jayanti, Kabupaten Tangerang, Banten 15610
    </div>

    <div class="kop-right">
      Telephone : (62-21) 5655320 - 22<br>
      Facsimile : (62-21) 5655323
    </div>
  </div>

  <div class="kop-line"></div>
</div>


      
<h1>CATATAN PRODUKSI</h1>
        <div class="subtitle">
          QR Code: ${item.qrCode} | Dicetak: ${tanggalCetak}
        </div>
        <div class="data-produksi-header">
  <h3>Data Produksi</h3>

  <span class="status-produksi ${
    item.konfrmasi ? "status-selesai" : "status-aktif"
  }">
    ${item.konfrmasi ? "Produksi Selesai" : "Produksi Aktif"}
  </span>
</div>

        </div>
        <div class="box">
          <div class="grid">
            <div><span class="label">Nama Produksi:</span> ${item.name}</div>
            <div><span class="label">Produk:</span> ${
              item.produk?.name || "-"
            }</div>
            <div><span class="label">Line:</span> ${
              item.line?.name || "-"
            }</div>
            <div><span class="label">Shift:</span> ${
              item.shift?.shift || "-"
            }</div>
            <div><span class="label">Jam:</span>
              ${
                item.shift
                  ? new Date(item.shift.jam_masuk).toLocaleTimeString()
                  : "-"
              }
              -
              ${
                item.shift
                  ? new Date(item.shift.jam_keluar).toLocaleTimeString()
                  : "-"
              }
            </div>
            <div><span class="label">Ketua Regu:</span> ${
              item.user?.name || "-"
            }</div>
            <div><span class="label">Target:</span> ${item.target ?? 0}</div>
            <div><span class="label">Hasil:</span> ${item.hasil ?? 0}</div>
            <div><span class="label">Reject:</span> ${item.reject ?? 0}</div>
            <div><span class="label">Unit Head:</span> ${
              item.unitHead ?? "-"
            }</div>
          </div>
      
          <p><span class="label">Catatan Produksi:</span><br>${
            item.catatan || "-"
          }</p>
        </div>
      
        <h3>Detail Log Mesin</h3>
      
        ${item.monitoring_mesin
          .map(
            (m, i) => `
          <div class="machine-box">
      
            <div class="machine-header">
              Mesin ${i + 1} – ${m.mesin?.name || "-"} (${
              m.mesin?.nomorMesin || "-"
            })
              <span class="badge ${m.status}">${m.status}</span>
            </div>
      
            <div class="grid">
              <div><span class="label">Tanggal:</span> ${new Date(
                m.createdAt
              ).toLocaleString()}</div>
              <div><span class="label">Operator:</span> ${
                m.user?.name || "-"
              }</div>
              <div><span class="label">Jenis Kerusakan:</span> ${
                m.jenisKerusakan || "-"
              }</div>
              <div><span class="label">Downtime:</span> ${
                m.downtime ?? 0
              } menit</div>
            </div>
      
            <div class="note">
              <strong>Catatan Operator:</strong><br>
              ${m.catatan || "-"}
            </div>
      
            <div class="note success">
              <strong>Catatan Akhir Mesin:</strong><br>
              ${m.catatanAkhir || "-"}
            </div>
      
            ${
              m.gambar?.length
                ? `
            <div class="images">
              ${m.gambar
                .map(
                  (g) => `
                <img src="http://localhost:3000${g.url}">
              `
                )
                .join("")}
            </div>`
                : ""
            }
      
          </div>
        `
          )
          .join("")}
      
        <div class="footer">
          Halaman ${index + 1} dari ${produksi.length}
        </div>
      
      </div>
      `
        )
        .join("")}
      
      </body>
      </html>
      `;

    const browser = await puppeteer.launch({ args: ["--no-sandbox"] });
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "networkidle0" });
    const pdfBuffer = await page.pdf({
      format: "A4",
      printBackground: true,
      margin: { top: "20px", right: "20px", bottom: "20px", left: "20px" },
    });
    await browser.close();

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="produksi-${qrCode}.pdf"`,
    });
    res.send(pdfBuffer);
  } catch (err) {
    console.error(err);
    res
      .status(500)
      .json({ message: err.message || "Terjadi kesalahan server" });
  }
});

router.get("/produksi", auth, async (req, res) => {
  try {
    const { startDate, endDate, shiftId, lineId } = req.query;

    const where = {};

    // filter tanggal
    if (startDate && endDate) {
      where.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate),
      };
    }

    // filter shift
    if (shiftId) {
      where.shiftId = Number(shiftId);
    }

    // filter line
    if (lineId) {
      where.lineId = Number(lineId);
    }

    const data = await prisma.monitoring_produksi.findMany({
      where,
      include: {
        produk: true,
        line: true,
        shift: true,
        user: { select: { id: true, name: true } },
        monitoring_mesin: {
          select: {
            status: true,
            downtime: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    res.json({
      total: data.length,
      data,
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

router.get("/summary", auth, async (req, res) => {
  try {
    const { startDate, endDate, shiftId, lineId } = req.query;

    /* ================================
       1. BUILD FILTER PRODUKSI
       ================================ */
    const whereProduksi = {};

    if (startDate && endDate) {
      whereProduksi.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate + "T23:59:59"),
      };
    }

    if (shiftId) whereProduksi.shiftId = Number(shiftId);
    if (lineId) whereProduksi.lineId = Number(lineId);

    /* ================================
       2. AMBIL DATA PRODUKSI
       ================================ */
    const produksi = await prisma.monitoring_produksi.findMany({
      where: whereProduksi,
      select: {
        hasil: true,
        reject: true,
        monitoring_mesin: {
          select: {
            downtime: true,
          },
        },
      },
    });

    /* ================================
       3. HITUNG TOTAL
       ================================ */
    let totalProduksi = 0;
    let totalReject = 0;
    let totalDowntime = 0;

    produksi.forEach((p) => {
      totalProduksi += p.hasil ?? 0;
      totalReject += p.reject ?? 0;

      p.monitoring_mesin.forEach((m) => {
        totalDowntime += m.downtime ?? 0;
      });
    });

    /* ================================
       4. HITUNG MESIN MASIH RUSAK
       (FIX UTAMA MASALAH KAMU)
       ================================ */
    const mesinBermasalah = await prisma.mesin.count({
      where: {
        kondisi: true, // true = masih rusak
        monitoringMesin: {
          some: {
            produksi: {
              ...(lineId && { lineId: Number(lineId) }),
              ...(shiftId && { shiftId: Number(shiftId) }),
              ...(startDate && endDate && {
                createdAt: {
                  gte: new Date(startDate),
                  lte: new Date(endDate + "T23:59:59"),
                },
              }),
            },
          },
        },
      },
    });

    /* ================================
       5. RESPONSE
       ================================ */
    res.json({
      totalProduksi,
      totalReject,
      totalDowntime,
      mesinBermasalah,
    });
  } catch (err) {
    console.error("SUMMARY ERROR:", err);
    res.status(500).json({
      message: "Gagal mengambil summary dashboard",
    });
  }
});

router.get("/chart", auth, async (req, res) => {
  try {
    const { startDate, endDate, shiftId, lineId, mode = "line" } = req.query;

    const whereProduksi = {};

    // ================= FILTER =================
    if (startDate && endDate) {
      whereProduksi.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate + "T23:59:59"),
      };
    }

    if (shiftId) whereProduksi.shiftId = Number(shiftId);
    if (lineId) whereProduksi.lineId = Number(lineId);

    // ================= QUERY =================
    const produksi = await prisma.monitoring_produksi.findMany({
      where: whereProduksi,
      include: {
        line: { select: { id: true, name: true } },
        shift: { select: { id: true, shift: true } },
        produk: { select: { id: true, name: true } },
      },
    });

    // ================= GROUPING =================
    const map = new Map();

    produksi.forEach((p) => {
      let key;
      let label;

      // ===== MODE LINE =====
      if (mode === "line") {
        key = p.line.id;
        label = p.line.name;
      }

      // ===== MODE SHIFT =====
      else if (mode === "shift") {
        key = p.shift.id;
        label = `Shift ${p.shift.shift}`;
      }

      // ===== MODE PRODUK =====
      else if (mode === "produk") {
        key = p.produk.id;
        label = p.produk.name;
      }

      // ===== DEFAULT =====
      else {
        key = p.line.id;
        label = p.line.name;
      }

      if (!map.has(key)) {
        map.set(key, {
          label,
          value: 0,
        });
      }

      map.get(key).value += p.hasil ?? 0;
    });

    // ================= RESPONSE =================
    res.json(Array.from(map.values()));
  } catch (err) {
    console.error(err);
    res.status(500).json({
      message: "Gagal mengambil data chart",
      error: err.message,
    });
  }
});

// GET /laporan/mesin-tersering-rusak
router.get("/mesin-tersering-rusak", auth, async (req, res) => {
  try {
    const { startDate, endDate, shiftId, lineId, limit = 5 } = req.query;

    const whereProduksi = {};
    if (startDate && endDate) {
      whereProduksi.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate + "T23:59:59"),
      };
    }
    if (shiftId) whereProduksi.shiftId = Number(shiftId);
    if (lineId) whereProduksi.lineId = Number(lineId);

    const logs = await prisma.monitoring_mesin.findMany({
      where: {
        status: { in: ["SEDANG", "PARAH"] },
        produksi: whereProduksi,
      },
      select: {
        mesinId: true,
        downtime: true,
        mesin: {
          select: {
            name: true,
            nomorMesin: true,
          },
        },
      },
    });

    const map = new Map();

    logs.forEach((l) => {
      if (!map.has(l.mesinId)) {
        map.set(l.mesinId, {
          label: `${l.mesin.name} (${l.mesin.nomorMesin})`,
          jumlahRusak: 0,
          totalDowntime: 0,
        });
      }

      const item = map.get(l.mesinId);
      item.jumlahRusak += 1;
      item.totalDowntime += l.downtime || 0;
    });

    const result = [...map.values()]
      .sort((a, b) => b.jumlahRusak - a.jumlahRusak)
      .slice(0, Number(limit));

    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /laporan/kerusakan-jenis
router.get("/kerusakan-jenis", auth, async (req, res) => {
  try {
    const { startDate, endDate, shiftId, lineId } = req.query;

    const whereProduksi = {};
    if (startDate && endDate) {
      whereProduksi.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate + "T23:59:59"),
      };
    }
    if (shiftId) whereProduksi.shiftId = Number(shiftId);
    if (lineId) whereProduksi.lineId = Number(lineId);

    const logs = await prisma.monitoring_mesin.findMany({
      where: {
        status: { in: ["SEDANG", "PARAH"] },
        produksi: whereProduksi,
      },
      select: {
        jenisKerusakan: true,
        downtime: true,
      },
    });

    const map = new Map();

    logs.forEach((l) => {
      const key = l.jenisKerusakan || "LAINNYA";

      if (!map.has(key)) {
        map.set(key, {
          label: key,
          jumlah: 0,
          totalDowntime: 0,
        });
      }

      const item = map.get(key);
      item.jumlah += 1;
      item.totalDowntime += l.downtime || 0;
    });

    const result = [...map.values()].sort(
      (a, b) => b.jumlah - a.jumlah
    );

    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// GET /laporan/reject-rate
router.get("/reject-rate", auth, async (req, res) => {
  try {
    const { startDate, endDate, shiftId, lineId } = req.query;

    const whereProduksi = {};

    // Filter tanggal
    if (startDate && endDate) {
      whereProduksi.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate + "T23:59:59"),
      };
    }

    // Filter shift
    if (shiftId) {
      whereProduksi.shiftId = Number(shiftId);
    }

    // Filter line
    if (lineId) {
      whereProduksi.lineId = Number(lineId);
    }

    // Ambil hanya field yang perlu (efisien)
    const produksi = await prisma.monitoring_produksi.findMany({
      where: whereProduksi,
      select: {
        hasil: true,
        reject: true,
      },
    });

    let totalProduksi = 0;
    let totalReject = 0;

    produksi.forEach((p) => {
      totalProduksi += p.hasil ?? 0;
      totalReject += p.reject ?? 0;
    });

    const rejectRate =
      totalProduksi > 0
        ? Number(((totalReject / totalProduksi) * 100).toFixed(2))
        : 0;

    res.json({
      totalProduksi,
      totalReject,
      rejectRate,
    });
  } catch (err) {
    console.error("Reject Rate Error:", err);
    res.status(500).json({ message: err.message });
  }
});

router.get("/dashboard/pdf", auth, async (req, res) => {
  try {
    const { startDate, endDate, shiftId, lineId } = req.query;

    /* ================= FILTER ================= */
    const whereProduksi = {};

    if (startDate && endDate) {
      whereProduksi.createdAt = {
        gte: new Date(startDate),
        lte: new Date(endDate + "T23:59:59"),
      };
    }
    if (shiftId) whereProduksi.shiftId = Number(shiftId);
    if (lineId) whereProduksi.lineId = Number(lineId);

    /* ================= SUMMARY ================= */
    const produksi = await prisma.monitoring_produksi.findMany({
      where: whereProduksi,
      select: {
        hasil: true,
        reject: true,
        monitoring_mesin: { select: { downtime: true } },
      },
    });

    let totalProduksi = 0;
    let totalReject = 0;
    let totalDowntime = 0;

    produksi.forEach((p) => {
      totalProduksi += p.hasil ?? 0;
      totalReject += p.reject ?? 0;
      p.monitoring_mesin.forEach((m) => {
        totalDowntime += m.downtime ?? 0;
      });
    });

    const rejectRate =
      totalProduksi > 0
        ? ((totalReject / totalProduksi) * 100).toFixed(2)
        : 0;

    /* ================= PRODUKSI PER LINE ================= */
    const produksiChart = await prisma.monitoring_produksi.findMany({
      where: whereProduksi,
      include: { line: { select: { id: true, name: true } } },
    });

    const chartMap = new Map();
    produksiChart.forEach((p) => {
      if (!p.line) return;
      if (!chartMap.has(p.line.id)) {
        chartMap.set(p.line.id, { label: p.line.name, value: 0 });
      }
      chartMap.get(p.line.id).value += p.hasil ?? 0;
    });
    const chartData = [...chartMap.values()];

    /* ================= MESIN RUSAK ================= */
    const mesinLogs = await prisma.monitoring_mesin.findMany({
      where: { status: { in: ["SEDANG", "PARAH"] }, produksi: whereProduksi },
      select: {
        mesinId: true,
        downtime: true,
        mesin: { select: { name: true, nomorMesin: true } },
      },
    });

    const mesinMap = new Map();
    mesinLogs.forEach((m) => {
      if (!mesinMap.has(m.mesinId)) {
        mesinMap.set(m.mesinId, {
          nama: `${m.mesin.name} (${m.mesin.nomorMesin})`,
          jumlah: 0,
        });
      }
      mesinMap.get(m.mesinId).jumlah++;
    });
    const mesinRusak = [...mesinMap.values()]
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 6);

    /* ================= JENIS KERUSAKAN ================= */
    const jenisLogs = await prisma.monitoring_mesin.findMany({
      where: { status: { in: ["SEDANG", "PARAH"] }, produksi: whereProduksi },
      select: { jenisKerusakan: true },
    });

    const jenisMap = new Map();
    jenisLogs.forEach((j) => {
      const key = j.jenisKerusakan || "LAINNYA";
      jenisMap.set(key, (jenisMap.get(key) || 0) + 1);
    });

    const kerusakanJenis = [...jenisMap.entries()].map(([jenis, jumlah]) => ({
      jenis,
      jumlah,
    }));

    /* ================= HTML ================= */
    const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<title>Laporan Dashboard Produksi</title>

<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2"></script>

<style>
@page { size: A4; margin: 18mm; }
body { font-family: Arial, sans-serif; font-size: 11px; color:#1f2937; }
/* ===== KOP SURAT ===== */
.kop-surat {
  margin-bottom: 20px;
  font-size: 11px;
  color: #1f3c88;
}

.kop-top {
  display: flex;
  gap: 15px;
  margin-bottom: 6px;
}

.kop-logo {
  height: 45px;
}

.kop-title {
  font-size: 20px;
  font-weight: bold;
  letter-spacing: 1px;
  color: #1f3c88;
}

.kop-bottom {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.kop-left {
  max-width: 60%;
  line-height: 1.4;
}

.kop-right {
  text-align: right;
  line-height: 1.4;
}

.kop-line {
  margin-top: 8px;
  border-bottom: 3px solid #1f3c88;
}

/* ===== TITLE ===== */
.title{text-align:center;margin:16px 0}
.title h1{margin:0;font-size:18px;letter-spacing:1px}

/* ===== SUMMARY ===== */
.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:18px}
.card{border:1px solid #d1d5db;border-radius:8px;padding:10px;text-align:center}
.card .value{font-size:18px;font-weight:bold}

/* ===== GRID ===== */
.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
.box{border:1px solid #d1d5db;border-radius:8px;padding:12px}
.full{margin-top:16px}

.footer{text-align:center;font-size:10px;margin-top:20px;border-top:1px solid #e5e7eb;padding-top:6px}
</style>
</head>

<body>

<div class="page">
<div class="kop-surat">
<!-- BARIS ATAS -->
<div class="kop-top">
<img
src="https://www.mayoraindah.co.id/assets/frontend/images/logo.png"
class="kop-logo"
/>
</div>

<!-- BARIS BAWAH -->
<div class="kop-bottom">
<div class="kop-left">
PT. Mayora Indah Tbk / Jayanti<br>
Jl. Pantura, Sumur Bandung, Kec. Jayanti, Kabupaten Tangerang, Banten 15610
</div>

<div class="kop-right">
Telephone : (62-21) 5655320 - 22<br>
Facsimile : (62-21) 5655323
</div>
</div>

<div class="kop-line"></div>
</div>

<div class="title">
  <h1>LAPORAN DASHBOARD PRODUKSI</h1>
  <div>Periode: ${startDate || "-"} s/d ${endDate || "-"}</div>
</div>

<div class="summary">
  <div class="card"><div class="value">${totalProduksi}</div>Total Produksi</div>
  <div class="card"><div class="value">${totalReject}</div>Total Reject</div>
  <div class="card"><div class="value">${rejectRate}%</div>Reject Rate</div>
  <div class="card"><div class="value">${totalDowntime}</div>Downtime (menit)</div>
</div>

<div class="grid">
  <div class="box">
    <b>Produksi per Line</b>
    <canvas id="chartProduksi" width="520" height="280"></canvas>
  </div>
  <div class="box">
    <b>Jenis Kerusakan</b>
    <canvas id="chartKerusakan" width="360" height="280"></canvas>
  </div>
</div>

<div class="box full">
  <b>Mesin Paling Sering Rusak</b>
  <canvas id="chartMesin" width="880" height="260"></canvas>
</div>

<div class="footer">Dicetak oleh sistem • ${new Date().toLocaleString()}</div>

<script>
Chart.register(ChartDataLabels);

/* PRODUKSI */
new Chart(chartProduksi,{
  type:"bar",
  data:{labels:${JSON.stringify(chartData.map(c=>c.label))},
    datasets:[{data:${JSON.stringify(chartData.map(c=>c.value))},backgroundColor:"#1d4ed8",borderRadius:6,barThickness:18}]},
  options:{responsive:false,indexAxis:"y",plugins:{legend:{display:false}}}
});

/* PIE */
new Chart(chartKerusakan,{
  type:"doughnut",
  data:{labels:${JSON.stringify(kerusakanJenis.map(k=>k.jenis))},
    datasets:[{data:${JSON.stringify(kerusakanJenis.map(k=>k.jumlah))},
    backgroundColor:["#2563eb","#dc2626","#f59e0b","#22c55e","#6b7280"]}]},
  options:{responsive:false,cutout:"55%",plugins:{
    datalabels:{formatter:(v,ctx)=>{
      const t=ctx.dataset.data.reduce((a,b)=>a+b,0);
      return ((v/t)*100).toFixed(1)+"%";
    },color:"#111",font:{size:10,weight:"bold"}},
    legend:{position:"right"}
  }}
});

/* MESIN */
new Chart(chartMesin,{
  type:"bar",
  data:{labels:${JSON.stringify(mesinRusak.map(m=>m.nama))},
    datasets:[{data:${JSON.stringify(mesinRusak.map(m=>m.jumlah))},backgroundColor:"#b91c1c",borderRadius:6,barThickness:16}]},
  options:{responsive:false,indexAxis:"y",plugins:{legend:{display:false}}}
});
</script>

</body>
</html>
`;

    const browser = await puppeteer.launch({ args: ["--no-sandbox"] });
    const page = await browser.newPage();

    await page.setViewport({ width: 1240, height: 1754, deviceScaleFactor: 2 });
    await page.setContent(html, { waitUntil: "networkidle0" });
    await new Promise((r) => setTimeout(r, 1200));

    const pdf = await page.pdf({ format: "A4", printBackground: true });
    await browser.close();

    res.set({
      "Content-Type": "application/pdf",
      "Content-Disposition": 'attachment; filename="dashboard-produksi.pdf"',
    });
    res.send(pdf);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

router.get("/produksi/full-pdf/:produkId", auth, async (req, res) => {
  try {
    const { produkId } = req.params;
    const { startDate, endDate, shiftId, lineId, mode = "produk" } = req.query;

    /* ================= FILTER ================= */
    const whereProduksi = { produkId: Number(produkId) };

    if (startDate && endDate) {
      whereProduksi.createdAt = {
        gte: new Date(startDate),
        lte: new Date(`${endDate}T23:59:59`),
      };
    }
    if (shiftId) whereProduksi.shiftId = Number(shiftId);
    if (lineId)  whereProduksi.lineId  = Number(lineId);

    /* ================= NAMA PRODUK ================= */
    const selectedProduk = await prisma.produk.findUnique({
      where: { id: Number(produkId) },
    });

    /* ================= DATA PRODUKSI ================= */
    const produksi = await prisma.monitoring_produksi.findMany({
      where: whereProduksi,
      orderBy: { createdAt: "asc" },
      include: {
        produk: true,
        line: true,
        shift: true,
        user: true, // ketua regu
        monitoring_mesin: {
          include: {
            mesin: true,
            user: true, // operator
          },
        },
      },
    });

    /* ================= HELPER PERSENTASE ================= */
    function persen(nilai, target) {
      if (!target || target === 0) return 0;
      const p = Math.round((nilai / target) * 100);
      return p > 100 ? 100 : p;
    }
    function warnaHasil(p) { return p < 95 ? "red" : "green"; }
    function warnaReject(p) { return p > 5 ? "red" : "green"; }

    /* ================= KPI GLOBAL ================= */
    let totalProduksi = 0;
    let totalReject = 0;
    let totalDowntime = 0;
    let totalMesinMasihRusak = 0;

    produksi.forEach((p) => {
      totalProduksi += p.hasil ?? 0;
      totalReject += p.reject ?? 0;
      p.monitoring_mesin.forEach((m) => {
        totalDowntime += m.downtime ?? 0;
        if (!m.statusAkhir && m.status !== "NORMAL") totalMesinMasihRusak++;
      });
    });

    /* ================= MESIN & JENIS KERUSAKAN ================= */
    const mesinMap = new Map();
    const jenisMap = new Map();

    produksi.forEach((p) => {
      p.monitoring_mesin.forEach((m) => {
        if (m.status === "SEDANG" || m.status === "PARAH") {
          if (!mesinMap.has(m.mesinId)) {
            mesinMap.set(m.mesinId, {
              nama: `${m.mesin.name} (${m.mesin.nomorMesin})`,
              jumlah: 0,
            });
          }
          mesinMap.get(m.mesinId).jumlah++;

          const jenis = m.jenisKerusakan || "LAINNYA";
          jenisMap.set(jenis, (jenisMap.get(jenis) || 0) + 1);
        }
      });
    });

    const mesinRusak = [...mesinMap.values()]
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 6);

    const jenisKerusakan = [...jenisMap.entries()].map(([jenis, jumlah]) => ({
      jenis,
      jumlah,
    }));

    /* ================= HTML FINAL ================= */
    const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<title>Laporan Produksi</title>

<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2"></script>

<style>
@page { size:A4; margin:18mm }
body { font-family:"Segoe UI",Arial,sans-serif; font-size:11px; color:#1f2937 }

.kop { display:grid; grid-template-columns:auto 1fr auto; gap:14px; align-items:center; border-bottom:3px solid #1e3a8a; padding-bottom:8px; }
.kop img { height:46px }

.title { text-align:center; margin:16px 0 }
.title h1 { margin:0; font-size:18px }

.kpi-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:18px; }
.kpi { border:1px solid #d1d5db; border-radius:8px; padding:10px; text-align:center; background:white; }
.kpi .value { font-size:18px; font-weight:bold }

/* 🔥 STATISTIK PREMIUM */
.stat-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:12px; }
.stat-card {
  border:1px solid #d1d5db;
  border-radius:12px;
  padding:12px;
  background:white;
  box-shadow:0 2px 8px rgba(0,0,0,.06);
}
.stat-title { text-align:center; font-weight:bold; margin-bottom:8px; color:#1e3a8a }

/* 🔥 PRODUKSI CARD (SAMA SEPERTI CETAK SEMUA PRODUK) */
.produk-title {
  margin-top:22px;
  padding:8px 12px;
  background:#e5e7eb;
  border-radius:6px;
  font-size:13px;
  font-weight:bold;
}

.produksi-card {
  border:1px solid #d1d5db;
  border-radius:12px;
  padding:12px;
  margin-top:10px;
  background:white;
  box-shadow:0 2px 6px rgba(0,0,0,.05);
}

.produksi-info {
  display:grid;
  grid-template-columns:repeat(4,1fr);
  gap:10px;
  font-size:10px;
  margin-bottom:10px;
}

.badge-green { color:#166534; font-weight:bold }
.badge-red   { color:#991b1b; font-weight:bold }

table { width:100%; border-collapse:collapse; margin-top:8px }
th, td { border:1px solid #d1d5db; padding:6px; text-align:center }
th { background:#f3f4f6 }
/* ===== KOP SURAT ===== */
.kop-surat {
  margin-bottom: 20px;
  font-size: 11px;
  color: #1f3c88;
}

.kop-top {
  display: flex;
  gap: 15px;
  margin-bottom: 6px;
}

.kop-logo {
  height: 45px;
}

.kop-title {
  font-size: 20px;
  font-weight: bold;
  letter-spacing: 1px;
  color: #1f3c88;
}

.kop-bottom {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.kop-left {
  max-width: 60%;
  line-height: 1.4;
}

.kop-right {
  text-align: right;
  line-height: 1.4;
}

.kop-line {
  margin-top: 8px;
  border-bottom: 3px solid #1f3c88;
}

.footer { text-align:center; font-size:10px; margin-top:20px; border-top:1px solid #e5e7eb; padding-top:6px; }
</style>
</head>

<body>

<div class="page">
<div class="kop-surat">
<!-- BARIS ATAS -->
<div class="kop-top">
<img
src="https://www.mayoraindah.co.id/assets/frontend/images/logo.png"
class="kop-logo"
/>
</div>

<!-- BARIS BAWAH -->
<div class="kop-bottom">
<div class="kop-left">
PT. Mayora Indah Tbk / Jayanti<br>
Jl. Pantura, Sumur Bandung, Kec. Jayanti, Kabupaten Tangerang, Banten 15610
</div>

<div class="kop-right">
Telephone : (62-21) 5655320 - 22<br>
Facsimile : (62-21) 5655323
</div>
</div>

<div class="kop-line"></div>
</div>


<div class="title">
  <h1>LAPORAN PRODUKSI</h1>
  Periode: ${startDate || "Semua"} s/d ${endDate || "Semua"} <br>
  <b>Produk: ${selectedProduk?.name || "-"}</b>
</div>

<div class="kpi-grid">
  <div class="kpi"><div class="value">${totalProduksi}</div>Total Produksi</div>
  <div class="kpi"><div class="value">${totalReject}</div>Total Reject</div>
  <div class="kpi"><div class="value">${totalDowntime}</div>Downtime</div>
  <div class="kpi"><div class="value">${totalMesinMasihRusak}</div>Mesin Rusak</div>
</div>

<div class="stat-grid">
  <div class="stat-card"><div class="stat-title">Jenis Kerusakan</div><canvas id="chartJenis"></canvas></div>
  <div class="stat-card"><div class="stat-title">Mesin Rusak</div><canvas id="chartMesin"></canvas></div>
</div>

${produksi.map(p=>{
  const persenHasil = persen(p.hasil ?? 0, p.target ?? 0);
  const persenReject = persen(p.reject ?? 0, p.target ?? 0);

  return `
<div class="produk-title">Produk : ${p.produk.name}</div>

<div class="produksi-card">

  <div class="produksi-info">
    <div><b>QR</b><br>${p.qrCode}</div>
    <div><b>Line</b><br>${p.line?.name || "-"}</div>
    <div><b>Shift</b><br>${p.shift?.shift || "-"}</div>
    <div><b>Tanggal</b><br>${new Date(p.createdAt).toLocaleDateString("id-ID")}</div>
  </div>

  <div class="produksi-info">
    <div><b>Ketua Regu</b><br>${p.user?.name || "-"}</div>
    <div><b>Unit Head</b><br>${p.unitHead || "-"}</div>
    <div><b>Target</b><br>${p.target ?? 0} pcs</div>
    <div><b>Hasil</b><br>${p.hasil ?? 0} pcs</div>
  </div>

  <div class="produksi-info">
    <div><b>Reject</b><br>${p.reject ?? 0} pcs</div>
    <div><b>% Hasil</b><br><span class="badge-${warnaHasil(persenHasil)}">${persenHasil}%</span></div>
    <div><b>% Reject</b><br><span class="badge-${warnaReject(persenReject)}">${persenReject}%</span></div>
  </div>

  <table>
    <tr>
      <th>No</th><th>Mesin</th><th>Operator</th><th>Status</th><th>Kerusakan</th><th>Downtime</th><th>Status Akhir</th>
    </tr>
    ${p.monitoring_mesin.map((m,idx)=>`
    <tr>
      <td>${idx+1}</td>
      <td>${m.mesin.name}</td>
      <td>${m.user?.name || "-"}</td>
      <td>${m.status}</td>
      <td>${m.jenisKerusakan ?? "-"}</td>
      <td>${m.downtime}</td>
      <td>${m.statusAkhir ? "Selesai" : "Belum"}</td>
    </tr>`).join("")}
  </table>

</div>
`}).join("")}

<div class="footer">
  Dicetak oleh sistem • ${new Date().toLocaleString("id-ID")}
</div>

<script>
window.chartJenisData   = { 
  labels:${JSON.stringify(jenisKerusakan.map(j=>j.jenis))}, 
  datasets:[{ 
    label: "Jumlah Kerusakan",      // 🔥 HILANGKAN UNDEFINED
    data:${JSON.stringify(jenisKerusakan.map(j=>j.jumlah))} 
  }] 
};

window.chartMesinData   = { 
  labels:${JSON.stringify(mesinRusak.map(m=>m.nama))}, 
  datasets:[{ 
    label: "Jumlah Kerusakan",      // 🔥 HILANGKAN UNDEFINED
    data:${JSON.stringify(mesinRusak.map(m=>m.jumlah))} 
  }] 
};

</script>

</body>
</html>
`;

    /* ================= PUPPETEER ================= */
    const browser = await puppeteer.launch({ headless:"new", args:["--no-sandbox"] });
    const page = await browser.newPage();
    await page.setViewport({ width:1240, height:1754, deviceScaleFactor:2 });

    await page.setContent(html, { waitUntil:"networkidle0" });

    await page.evaluate(() => {
      Chart.register(ChartDataLabels);
      new Chart(document.getElementById("chartJenis"), { type:"doughnut", data:window.chartJenisData, options:{ responsive:false, animation:false, cutout:"55%" } });
      new Chart(document.getElementById("chartMesin"), { type:"bar", data:window.chartMesinData, options:{ responsive:false, animation:false, indexAxis:"y" } });
    });

    await page.evaluate(() => new Promise(r => setTimeout(r, 1500)));

    const pdf = await page.pdf({ format:"A4", printBackground:true });
    await browser.close();

    res.set({
      "Content-Type":"application/pdf",
      "Content-Disposition":'attachment; filename="laporan-produksi-produk.pdf"',
    });

    res.send(pdf);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});

router.get("/produksi/full-pdf", auth, async (req, res) => {
  try {
    const { startDate, endDate, shiftId, lineId, mode = "produk" } = req.query;

    /* ================= FILTER ================= */
    const whereProduksi = {};
    if (startDate && endDate) {
      whereProduksi.createdAt = {
        gte: new Date(startDate),
        lte: new Date(`${endDate}T23:59:59`),
      };
    }
    if (shiftId) whereProduksi.shiftId = Number(shiftId);
    if (lineId) whereProduksi.lineId = Number(lineId);

    /* ================= AMBIL DATA ================= */
    const produksi = await prisma.monitoring_produksi.findMany({
      where: whereProduksi,
      orderBy: { createdAt: "asc" },
      include: {
        produk: true,
        line: true,
        shift: true,
        user: true,
        monitoring_mesin: {
          include: {
            mesin: true,
            user: true,
          },
        },
      },
    });

    /* ================= HELPER ================= */
    function persen(nilai, target) {
      if (!target || target === 0) return 0;
      const p = Math.round((nilai / target) * 100);
      return p > 100 ? 100 : p;
    }
    function warnaHasil(p) { return p < 95 ? "red" : "green"; }
    function warnaReject(p) { return p > 5 ? "red" : "green"; }

    /* ================= KPI GLOBAL ================= */
    let totalProduksi = 0;
    let totalReject = 0;
    let totalDowntime = 0;
    let totalMesinMasihRusak = 0;

    produksi.forEach((p) => {
      totalProduksi += p.hasil ?? 0;
      totalReject += p.reject ?? 0;

      p.monitoring_mesin.forEach((m) => {
        totalDowntime += m.downtime ?? 0;
        if (!m.statusAkhir && m.status !== "NORMAL") totalMesinMasihRusak++;
      });
    });

    /* ================= STATISTIK (ASLI – TIDAK DIUBAH) ================= */
    const statMap = new Map();
    produksi.forEach((p) => {
      let key, label;

      switch (mode) {
        case "line":
          if (!p.line) return;
          key = p.line.id;
          label = p.line.name;
          break;
        case "shift":
          if (!p.shift) return;
          key = p.shift.id;
          label = `Shift ${p.shift.shift}`;
          break;
        default:
          if (!p.produk) return;
          key = p.produk.id;
          label = p.produk.name;
      }

      if (!statMap.has(key)) statMap.set(key, { label, hasil: 0, reject: 0 });
      const row = statMap.get(key);
      row.hasil += p.hasil ?? 0;
      row.reject += p.reject ?? 0;
    });

    const statData = [...statMap.values()];

    /* ================= MESIN & JENIS (ASLI – TIDAK DIUBAH) ================= */
    const mesinMap = new Map();
    const jenisMap = new Map();

    produksi.forEach((p) => {
      p.monitoring_mesin.forEach((m) => {
        if (m.status === "SEDANG" || m.status === "PARAH") {
          if (!mesinMap.has(m.mesinId)) {
            mesinMap.set(m.mesinId, {
              nama: `${m.mesin.name} (${m.mesin.nomorMesin})`,
              jumlah: 0,
            });
          }
          mesinMap.get(m.mesinId).jumlah++;

          const jenis = m.jenisKerusakan || "LAINNYA";
          jenisMap.set(jenis, (jenisMap.get(jenis) || 0) + 1);
        }
      });
    });

    const mesinRusak = [...mesinMap.values()]
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 6);

    const jenisKerusakan = [...jenisMap.entries()].map(([jenis, jumlah]) => ({
      jenis,
      jumlah,
    }));

    /* ================= GROUP PRODUK ================= */
    const produkGroup = {};
    produksi.forEach((p) => {
      const namaProduk = p.produk ? p.produk.name : "TANPA PRODUK";
      if (!produkGroup[namaProduk]) produkGroup[namaProduk] = [];
      produkGroup[namaProduk].push(p);
    });

    /* ================= HTML (STATISTIK DIRAPIHKAN 🔥, YANG LAIN AMAN) ================= */
    const html = `
<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
<title>Laporan Produksi</title>

<script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
<script src="https://cdn.jsdelivr.net/npm/chartjs-plugin-datalabels@2"></script>

<style>
@page { size:A4; margin:18mm }
body { font-family:"Segoe UI",Arial,sans-serif; font-size:11px; color:#1f2937 }

.kop { display:grid; grid-template-columns:auto 1fr auto; gap:14px; align-items:center; border-bottom:3px solid #1e3a8a; padding-bottom:8px; }
.kop img { height:46px }
.kop strong { font-size:14px; color:#1e3a8a }

.title { text-align:center; margin:16px 0 }
.title h1 { margin:0; font-size:18px }

.kpi-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:10px; margin-bottom:18px; }
.kpi { border:1px solid #d1d5db; border-radius:8px; padding:10px; text-align:center; background:white; }
.kpi .value { font-size:18px; font-weight:bold }

.badge-green { color:#166534; font-weight:bold }
.badge-red   { color:#991b1b; font-weight:bold }

/* 🔥 STATISTIK PREMIUM */
.stat-grid { display:grid; grid-template-columns:1fr 1fr; gap:16px; margin-top:10px; }

.stat-card {
  border:1px solid #d1d5db;
  border-radius:12px;
  padding:12px;
  background:white;
  box-shadow:0 2px 8px rgba(0,0,0,.06);
}

.stat-title {
  text-align:center;
  font-weight:bold;
  margin-bottom:8px;
  color:#1e3a8a;
  font-size:12px;
}

.produk-title { margin-top:22px; padding:8px 10px; background:#e5e7eb; font-size:13px; font-weight:bold; }

.produksi-card { border:1px solid #d1d5db; border-radius:8px; padding:10px; margin-top:10px; background:#f9fafb; }

.produksi-info { display:grid; grid-template-columns:repeat(4,1fr); gap:8px; font-size:10px; margin-bottom:8px; }

table { width:100%; border-collapse:collapse; }
th, td { border:1px solid #d1d5db; padding:6px; }
th { background:#f3f4f6 }
/* ===== KOP SURAT ===== */
.kop-surat {
  margin-bottom: 20px;
  font-size: 11px;
  color: #1f3c88;
}

.kop-top {
  display: flex;
  gap: 15px;
  margin-bottom: 6px;
}

.kop-logo {
  height: 45px;
}

.kop-title {
  font-size: 20px;
  font-weight: bold;
  letter-spacing: 1px;
  color: #1f3c88;
}

.kop-bottom {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.kop-left {
  max-width: 60%;
  line-height: 1.4;
}

.kop-right {
  text-align: right;
  line-height: 1.4;
}

.kop-line {
  margin-top: 8px;
  border-bottom: 3px solid #1f3c88;
}

.footer { text-align:center; font-size:10px; margin-top:20px; border-top:1px solid #e5e7eb; padding-top:6px; }

.page-break { page-break-before: always; }
</style>
</head>

<body>

<div class="page">
<div class="kop-surat">
<!-- BARIS ATAS -->
<div class="kop-top">
<img
src="https://www.mayoraindah.co.id/assets/frontend/images/logo.png"
class="kop-logo"
/>
</div>

<!-- BARIS BAWAH -->
<div class="kop-bottom">
<div class="kop-left">
PT. Mayora Indah Tbk / Jayanti<br>
Jl. Pantura, Sumur Bandung, Kec. Jayanti, Kabupaten Tangerang, Banten 15610
</div>

<div class="kop-right">
Telephone : (62-21) 5655320 - 22<br>
Facsimile : (62-21) 5655323
</div>
</div>

<div class="kop-line"></div>
</div>


<div class="title">
  <h1>LAPORAN PRODUKSI</h1>
  Periode: ${startDate || "-"} s/d ${endDate || "-"}
</div>

<div class="kpi-grid">
  <div class="kpi"><div class="value">${totalProduksi} pcs</div>Total Produksi</div>
  <div class="kpi"><div class="value">${totalReject} pcs</div>Total Reject</div>
  <div class="kpi"><div class="value">${totalDowntime}</div>Downtime (menit)</div>
  <div class="kpi"><div class="value">${totalMesinMasihRusak}</div>Mesin Masih Rusak</div>
</div>

<!-- 🔥 STATISTIK DALAM KOTAK -->
<div class="stat-grid">
  <div class="stat-card">
    <div class="stat-title">Produksi</div>
    <canvas id="chartProduksi"></canvas>
  </div>

  <div class="stat-card">
    <div class="stat-title">Reject</div>
    <canvas id="chartReject"></canvas>
  </div>
</div>

<div class="stat-grid" style="margin-top:16px">
  <div class="stat-card">
    <div class="stat-title">Jenis Kerusakan</div>
    <canvas id="chartJenis"></canvas>
  </div>

  <div class="stat-card">
    <div class="stat-title">Mesin Rusak</div>
    <canvas id="chartMesin"></canvas>
  </div>
</div>

<!-- 🔥 PINDAH KE HALAMAN 2 -->
<div class="page-break"></div>

${Object.entries(produkGroup).map(([produk, produksis]) => `
<div class="produk-title">Produk : ${produk}</div>
${produksis.map(p=>{

  const persenHasil = persen(p.hasil ?? 0, p.target ?? 0);
  const persenReject = persen(p.reject ?? 0, p.target ?? 0);

  return `
<div class="produksi-card">

  <div class="produksi-info">
    <div><b>QR</b><br>${p.qrCode}</div>
    <div><b>Line</b><br>${p.line?.name || "-"}</div>
    <div><b>Shift</b><br>${p.shift?.shift || "-"}</div>
    <div><b>Tanggal</b><br>${new Date(p.createdAt).toLocaleDateString("id-ID")}</div>
  </div>

  <div class="produksi-info">
    <div><b>Ketua Regu</b><br>${p.user?.name || "-"}</div>
    <div><b>Unit Head</b><br>${p.unitHead || "-"}</div>
    <div><b>Target</b><br>${p.target ?? 0} pcs</div>
    <div><b>Hasil</b><br>${p.hasil ?? 0} pcs</div>
  </div>

  <div class="produksi-info">
    <div><b>Reject</b><br>${p.reject ?? 0} pcs</div>
    <div><b>% Hasil</b><br><span class="badge-${warnaHasil(persenHasil)}">${persenHasil}%</span></div>
    <div><b>% Reject</b><br><span class="badge-${warnaReject(persenReject)}">${persenReject}%</span></div>
  </div>

  <table>
    <tr>
      <th>No</th><th>Mesin</th><th>Operator</th><th>Status</th><th>Kerusakan</th><th>Downtime</th><th>Status Akhir</th>
    </tr>
    ${p.monitoring_mesin.map((m,idx)=>`
    <tr>
      <td>${idx+1}</td>
      <td>${m.mesin.name}</td>
      <td>${m.user?.name || "-"}</td>
      <td>${m.status}</td>
      <td>${m.jenisKerusakan ?? "-"}</td>
      <td>${m.downtime}</td>
      <td>${m.statusAkhir ? "Selesai" : "Belum"}</td>
    </tr>`).join("")}
  </table>

</div>`}).join("")}
`).join("")}

<div class="footer">
  Dicetak oleh sistem • ${new Date().toLocaleString("id-ID")}
</div>

<!-- 🔒 DATA CHART (ASLI – TIDAK DIUBAH) -->
<script>
window.chartProduksiData = { labels:${JSON.stringify(statData.map(s=>s.label))}, datasets:[{ data:${JSON.stringify(statData.map(s=>s.hasil))}, backgroundColor:"#1d4ed8" }] };
window.chartRejectData   = { labels:${JSON.stringify(statData.map(s=>s.label))}, datasets:[{ data:${JSON.stringify(statData.map(s=>s.reject))} }] };
window.chartJenisData    = { labels:${JSON.stringify(jenisKerusakan.map(j=>j.jenis))}, datasets:[{ data:${JSON.stringify(jenisKerusakan.map(j=>j.jumlah))} }] };
window.chartMesinData    = { labels:${JSON.stringify(mesinRusak.map(m=>m.nama))}, datasets:[{ data:${JSON.stringify(mesinRusak.map(m=>m.jumlah))}, backgroundColor:"#b91c1c" }] };
</script>

</body>
</html>
`;

    /* ================= PUPPETEER (ASLI 🔒) ================= */
    const browser = await puppeteer.launch({ headless:"new", args:["--no-sandbox"] });
    const page = await browser.newPage();
    await page.setViewport({ width:1240, height:1754, deviceScaleFactor:2 });

    await page.setContent(html, { waitUntil:"networkidle0" });

    await page.evaluate(() => {
      Chart.register(ChartDataLabels);

      new Chart(document.getElementById("chartProduksi"), { type:"bar", data:window.chartProduksiData, options:{ responsive:false, animation:false } });
      new Chart(document.getElementById("chartReject"),   { type:"pie", data:window.chartRejectData,   options:{ responsive:false, animation:false } });
      new Chart(document.getElementById("chartJenis"),    { type:"doughnut", data:window.chartJenisData, options:{ responsive:false, animation:false, cutout:"55%" } });
      new Chart(document.getElementById("chartMesin"),    { type:"bar", data:window.chartMesinData,    options:{ responsive:false, animation:false, indexAxis:"y" } });
    });

    await page.evaluate(() => new Promise(r => setTimeout(r, 1500)));

    const pdf = await page.pdf({ format:"A4", printBackground:true });
    await browser.close();

    res.set({
      "Content-Type":"application/pdf",
      "Content-Disposition":'attachment; filename="laporan-produksi.pdf"',
    });
    res.send(pdf);

  } catch (err) {
    console.error(err);
    res.status(500).json({ message: err.message });
  }
});






















export default router;
