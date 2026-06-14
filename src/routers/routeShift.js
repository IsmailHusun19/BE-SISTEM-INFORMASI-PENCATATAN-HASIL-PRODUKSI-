import express from "express";
import { prisma } from "../config/database.js";
import { auth } from "../middlewares/auth.js";

const router = express.Router();

// Create Shift
router.post("/", auth, async (req, res) => {
  try {
    const { shift, jam_masuk, jam_keluar } = req.body;

    const newShift = await prisma.shift.create({
      data: {
        shift,
        jam_masuk: new Date(jam_masuk),
        jam_keluar: new Date(jam_keluar),
      },
      select: { id: true, shift: true, jam_masuk: true, jam_keluar: true, createdAt: true },
    });

    res.status(201).json({ message: "Shift berhasil dibuat", data: newShift });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get all Shift
router.get("/", auth, async (req, res) => {
  try {
    const shifts = await prisma.shift.findMany({
      select: { id: true, shift: true, jam_masuk: true, jam_keluar: true, createdAt: true },
    });

    res.json({ message: "success", data: shifts });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get Shift by ID
router.get("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;

    const shift = await prisma.shift.findUnique({
      where: { id: parseInt(id) },
      select: { id: true, shift: true, jam_masuk: true, jam_keluar: true, createdAt: true },
    });

    if (!shift) return res.status(404).json({ message: "Shift tidak ditemukan" });

    res.json({ message: "success", data: shift });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Update Shift
router.put("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { shift, jam_masuk, jam_keluar } = req.body;

    const updatedShift = await prisma.shift.update({
      where: { id: parseInt(id) },
      data: {
        shift,
        jam_masuk: new Date(jam_masuk),
        jam_keluar: new Date(jam_keluar),
      },
      select: { id: true, shift: true, jam_masuk: true, jam_keluar: true, createdAt: true },
    });

    res.json({ message: "Shift berhasil diperbarui", data: updatedShift });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete Shift
router.delete("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;

    await prisma.shift.delete({
      where: { id: parseInt(id) },
    });

    res.json({ message: "Shift berhasil dihapus" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

export default router;
