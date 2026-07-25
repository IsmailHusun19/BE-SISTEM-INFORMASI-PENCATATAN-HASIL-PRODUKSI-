import express from "express";
import bcrypt from "bcryptjs";
import { prisma } from "../config/database.js";
import { auth } from "../middlewares/auth.js";
import { generateToken } from "../config/jwt.js";
import multer from "multer";

const router = express.Router();
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, "uploads/");
  },
  filename: function (req, file, cb) {
    const ext = file.originalname.split(".").pop();
    cb(null, `avatar_${req.user.id}_${Date.now()}.${ext}`);
  },
});

const upload = multer({ storage });

const generateNIK = async () => {
  let nik;
  let exists;

  do {
    nik = Math.floor(1000000000 + Math.random() * 9000000000).toString(); // 10 digit
    exists = await prisma.users.findUnique({ where: { nik } });
  } while (exists);

  return nik;
};

const validateUser = (req, res, next) => {
  const { nik, name, email, password, role } = req.body;

  if ( !name || !email || !password || !role) {
    return res.status(400).json({ message: "Semua field harus diisi" });
  }

  next();
};

// Get current logged-in user
router.get("/me", auth, async (req, res) => {
  try {
    const user = await prisma.users.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        nik: true,
        name: true,
        email: true,
        role: true,
        avatar: true,
        createdAt: true,
      },
    });

    if (!user) {
      return res.status(404).json({ message: "User tidak ditemukan" });
    }

    res.json({
      success: true,
      user,
    });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
});

// Login
router.post("/login", async (req, res) => {
  const { email, password } = req.body;

  try {
    const user = await prisma.users.findUnique({ where: { email } });
    if (!user) return res.status(400).json({ message: "Email tidak ditemukan" });

    // Cek password
    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ message: "Password salah" });

    // Generate JWT
    const token = generateToken({
      id: user.id,
      nik: user.nik,
      name: user.name,
      email: user.email,
      role: user.role,
    });

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      maxAge: 24 * 60 * 60 * 1000,
    });

    res.json({
      success: true,
      user: {
        id: user.id,
        nik: user.nik,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
    
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Terjadi kesalahan server" });
  }
});

// Get user
router.get("/", auth, async (req, res) => {
  const users = await prisma.users.findMany({
    select: { id: true, nik: true, name: true, email: true, role: true, createdAt: true },
  });
  res.json({ message: "success", data: users });
});

// Get all user
router.get("/all", auth, async (req, res) => {
  try {
    const users = await prisma.users.findMany({
      where: {
        NOT: {
          role: "ADMIN", // exclude admin
        },
      },
      select: { id: true, nik: true, name: true, email: true, role: true, createdAt: true },
    });

    res.json({ message: "success", data: users });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Get user by ID
router.get("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;

    // Mencari user berdasarkan id
    const user = await prisma.users.findUnique({
      where: { id: parseInt(id) }, // pastikan id di-convert ke number
      select: { id: true, nik: true, name: true, email: true, role: true, createdAt: true },
    });

    if (!user) {
      return res.status(404).json({ message: "User tidak ditemukan" });
    }

    res.json({ message: "success", data: user });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Daftar akun
router.post("/", auth, validateUser, async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    const exist = await prisma.users.findUnique({ where: { email } });
    if (exist) {
      return res.status(400).json({ message: "Email sudah terdaftar" });
    }

    const nik = await generateNIK();
    const hashed = await bcrypt.hash(password, 10);

    const user = await prisma.users.create({
      data: {
        name,
        nik,
        email,
        password: hashed,
        role,
      },
      select: {
        id: true,
        nik: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      message: "User berhasil dibuat",
      data: user,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// update akun me
router.put("/me", auth, upload.single("avatar"), async (req, res) => {
  try {
    const userId = req.user.id;
    let data = req.body || {};

    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }
    if (req.file) {
      data.avatar = req.file.path.replace(/\\/g, "/");
    }

    const user = await prisma.users.update({
      where: { id: Number(userId) },
      data,
      select: { id: true, nik: true, name: true, email: true, role: true, avatar: true },
    });

    res.json({ message: "Akun berhasil diperbarui", data: user });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Edit aKun
router.put("/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;
    let data = req.body;

    if (data.password) {
      data.password = await bcrypt.hash(data.password, 10);
    }

    const user = await prisma.users.update({
      where: { id: Number(id) },
      data,
      select: { id: true, nik: true, name: true, email: true, role: true },
    });

    res.json({ message: "User diperbarui", data: user });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Delete akun
router.delete("/:id", auth, async (req, res) => {
  try {
    const id = Number(req.params.id);

    if (isNaN(id)) {
      return res.status(400).json({ message: "ID tidak valid" });
    }

    await prisma.$transaction([
      // hapus monitoring mesin user
      prisma.monitoring_mesin.deleteMany({
        where: { userId: id },
      }),

      // hapus monitoring produksi user
      prisma.monitoring_produksi.deleteMany({
        where: { userId: id },
      }),

      // terakhir hapus user
      prisma.users.delete({
        where: { id },
      }),
    ]);

    res.json({ message: "User dan seluruh relasinya berhasil dihapus" });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});


// Logout
router.post("/logout", (req, res) => {
  res.clearCookie("token", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });

  res.json({ message: "Logout berhasil" });
});


export default router;
