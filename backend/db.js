const mongoose = require("mongoose");

async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("MongoDB connected");
}

const adminSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
  },
  { timestamps: true }
);

const busSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    from: { type: String, required: true, trim: true },
    to: { type: String, required: true, trim: true },
    departure: { type: Date, required: true },
    arrival: { type: Date, required: true },
    price: { type: Number, required: true, min: 0 },
    totalSeats: { type: Number, default: 40, min: 4, max: 60 },
    bookedSeats: { type: [Number], default: [] },
    type: { type: String, default: "AC Sleeper" },
  },
  { timestamps: true }
);

const bookingSchema = new mongoose.Schema(
  {
    bus: { type: mongoose.Schema.Types.ObjectId, ref: "Bus", required: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    seats: { type: [Number], required: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    amount: { type: Number, required: true },
    reference: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

const Admin = mongoose.model("Admin", adminSchema);
const User = mongoose.model("User", userSchema);
const Bus = mongoose.model("Bus", busSchema);
const Booking = mongoose.model("Booking", bookingSchema);

// Look up the admin by email (used by the login route)
const findAdminByEmail = (email) => Admin.findOne({ email: String(email).toLowerCase().trim() });

module.exports = { connectDB, Admin, User, Bus, Booking, findAdminByEmail };
