require("dotenv").config();
const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { connectDB, User, Bus, Booking, findAdminByEmail } = require("./db");

const app = express();
const isProd = process.env.NODE_ENV === "production";

app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json());
app.use(cookieParser());

const wrap = (fn) => (req, res, next) => fn(req, res, next).catch(next);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ---------- Auth: JWT stored in an HttpOnly cookie ---------- */

const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: isProd,
  maxAge: 2 * 60 * 60 * 1000,
};

// Verify the token on every protected request
function verifyAdmin(req, res, next) {
  const token = req.cookies.token;
  if (!token) return res.status(401).json({ message: "Access denied. Please log in." });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.role !== "admin") return res.status(403).json({ message: "Access denied." });
    req.admin = payload;
    next();
  } catch {
    res.clearCookie("token");
    res.status(401).json({ message: "Session expired. Please log in again." });
  }
}

app.post(
  "/api/admin/login",
  wrap(async (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ message: "Enter your email and password." });

    const admin = await findAdminByEmail(email);
    const ok = admin && (await bcrypt.compare(password, admin.passwordHash));
    if (!ok) return res.status(401).json({ message: "Email or password is incorrect." });

    const token = jwt.sign({ id: admin._id, email: admin.email, role: "admin" }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || "2h",
    });
    res.cookie("token", token, cookieOptions);
    res.json({ email: admin.email });
  })
);

app.post("/api/admin/logout", (req, res) => {
  res.clearCookie("token", { ...cookieOptions, maxAge: undefined });
  res.json({ ok: true });
});

// The frontend can't read an HttpOnly cookie, so it asks this route on page load
app.get("/api/admin/me", verifyAdmin, (req, res) => res.json({ email: req.admin.email }));

/* ---------- Customer accounts (separate cookie from admin) ---------- */

function verifyUser(req, res, next) {
  const token = req.cookies.userToken;
  if (!token) return res.status(401).json({ message: "Please sign in to continue." });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.role !== "user") throw new Error("wrong role");
    req.user = payload;
    next();
  } catch {
    res.clearCookie("userToken");
    res.status(401).json({ message: "Your session expired. Please sign in again." });
  }
}

function startUserSession(res, user) {
  const token = jwt.sign({ id: user._id, email: user.email, name: user.name, role: "user" }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });
  res.cookie("userToken", token, { ...cookieOptions, maxAge: 7 * 24 * 3600 * 1000 });
  return { id: user._id, name: user.name, email: user.email };
}

app.post("/api/auth/register", wrap(async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name?.trim()) return res.status(400).json({ message: "Enter your name." });
  if (!/^\S+@\S+\.\S+$/.test(email || "")) return res.status(400).json({ message: "Enter a valid email address." });
  if (!password || password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters." });

  const exists = await User.findOne({ email: email.toLowerCase().trim() });
  if (exists) return res.status(409).json({ message: "An account with this email already exists. Sign in instead." });

  const user = await User.create({
    name: name.trim(),
    email,
    passwordHash: await bcrypt.hash(password, 12),
  });
  res.status(201).json(startUserSession(res, user));
}));

app.post("/api/auth/login", wrap(async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ message: "Enter your email and password." });
  const user = await User.findOne({ email: String(email).toLowerCase().trim() });
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) return res.status(401).json({ message: "Email or password is incorrect." });
  res.json(startUserSession(res, user));
}));

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie("userToken", { ...cookieOptions, maxAge: undefined });
  res.json({ ok: true });
});

app.get("/api/auth/me", verifyUser, (req, res) =>
  res.json({ id: req.user.id, name: req.user.name, email: req.user.email })
);

app.get("/api/bookings/mine", verifyUser, wrap(async (req, res) => {
  res.json(
    await Booking.find({ user: req.user.id })
      .sort({ createdAt: -1 })
      .populate("bus", "name from to departure arrival type")
  );
}));

/* ---------- Public routes ---------- */

app.get(
  "/api/buses",
  verifyUser,
  wrap(async (req, res) => {
    const { from, to, date } = req.query;
    const filter = {};
    if (from) filter.from = new RegExp(`^${escapeRegex(from.trim())}$`, "i");
    if (to) filter.to = new RegExp(`^${escapeRegex(to.trim())}$`, "i");

    if (date) {
      const start = new Date(`${date}T00:00:00`);
      const end = new Date(start.getTime() + 24 * 3600 * 1000);
      filter.departure = { $gte: start, $lt: end };
    } else {
      filter.departure = { $gte: new Date() };
    }
    res.json(await Bus.find(filter).sort({ departure: 1 }).limit(100));
  })
);

app.get(
  "/api/buses/:id",
  verifyUser,
  wrap(async (req, res) => {
    const bus = await Bus.findById(req.params.id);
    if (!bus) return res.status(404).json({ message: "Bus not found." });
    res.json(bus);
  })
);

app.post(
  "/api/bookings",
  verifyUser,
  wrap(async (req, res) => {
    const { busId, seats, name, phone } = req.body || {};
    if (!busId || !Array.isArray(seats) || seats.length === 0)
      return res.status(400).json({ message: "Pick at least one seat." });
    if (seats.length > 6) return res.status(400).json({ message: "You can book up to 6 seats at a time." });
    if (!name?.trim() || !/^\d{10}$/.test(String(phone || "").trim()))
      return res.status(400).json({ message: "Enter your name and a 10-digit phone number." });

    const bus = await Bus.findById(busId);
    if (!bus) return res.status(404).json({ message: "Bus not found." });

    const clean = [...new Set(seats.map(Number))];
    if (clean.some((s) => !Number.isInteger(s) || s < 1 || s > bus.totalSeats))
      return res.status(400).json({ message: "One of the seats is not valid." });

    // Atomic: only succeeds if none of the seats were taken in the meantime
    const result = await Bus.updateOne(
      { _id: busId, bookedSeats: { $nin: clean } },
      { $push: { bookedSeats: { $each: clean } } }
    );
    if (result.modifiedCount === 0)
      return res.status(409).json({ message: "Someone just booked one of those seats. Pick another." });

    const booking = await Booking.create({
      bus: busId,
      user: req.user.id,
      seats: clean,
      name: name.trim(),
      phone: phone.trim(),
      amount: clean.length * bus.price,
      reference: "BB" + crypto.randomBytes(3).toString("hex").toUpperCase(),
    });
    res.status(201).json(booking);
  })
);

/* ---------- Admin routes (protected) ---------- */

app.get("/api/admin/buses", verifyAdmin, wrap(async (req, res) => {
  res.json(await Bus.find().sort({ departure: -1 }).limit(100));
}));

app.post("/api/admin/buses", verifyAdmin, wrap(async (req, res) => {
  const { name, from, to, departure, arrival, price, totalSeats, type } = req.body || {};
  if (!name || !from || !to || !departure || !arrival || price == null)
    return res.status(400).json({ message: "Fill in all the bus details." });
  if (new Date(arrival) <= new Date(departure))
    return res.status(400).json({ message: "Arrival must be after departure." });
  const bus = await Bus.create({ name, from, to, departure, arrival, price, totalSeats: totalSeats || 40, type });
  res.status(201).json(bus);
}));

app.delete("/api/admin/buses/:id", verifyAdmin, wrap(async (req, res) => {
  await Bus.findByIdAndDelete(req.params.id);
  await Booking.deleteMany({ bus: req.params.id });
  res.json({ ok: true });
}));

app.get("/api/admin/bookings", verifyAdmin, wrap(async (req, res) => {
  res.json(await Booking.find().sort({ createdAt: -1 }).limit(100).populate("bus", "name from to departure"));
}));

/* ---------- Errors ---------- */

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: "Something went wrong on the server." });
});

connectDB()
  .then(() => app.listen(process.env.PORT || 5000, () => console.log(`API running on port ${process.env.PORT || 5000}`)))
  .catch((e) => {
    console.error("Could not connect to MongoDB:", e.message);
    process.exit(1);
  });
