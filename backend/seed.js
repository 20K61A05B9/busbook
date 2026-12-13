require("dotenv").config();
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const { connectDB, Admin, User, Bus, Booking } = require("./db");

// [from, to, hours, base fare]
const routes = [
  ["Hyderabad", "Bengaluru", 8.5, 850],
  ["Bengaluru", "Hyderabad", 8.5, 850],
  ["Hyderabad", "Chennai", 11, 1100],
  ["Chennai", "Hyderabad", 11, 1100],
  ["Hyderabad", "Vijayawada", 5, 520],
  ["Vijayawada", "Hyderabad", 5, 520],
  ["Hyderabad", "Visakhapatnam", 10, 1050],
  ["Visakhapatnam", "Hyderabad", 10, 1050],
  ["Hyderabad", "Mumbai", 14, 1450],
  ["Mumbai", "Hyderabad", 14, 1450],
  ["Hyderabad", "Pune", 10, 1050],
  ["Pune", "Hyderabad", 10, 1050],
  ["Bengaluru", "Chennai", 6, 650],
  ["Chennai", "Bengaluru", 6, 640],
  ["Bengaluru", "Mumbai", 16, 1600],
  ["Mumbai", "Pune", 3.5, 450],
  ["Pune", "Mumbai", 3.5, 450],
  ["Chennai", "Coimbatore", 8, 780],
  ["Vijayawada", "Chennai", 7, 700],
  ["Visakhapatnam", "Vijayawada", 6, 560],
];
const operators = [
  "Orange Express", "SkyLine Travels", "Greenline", "Royal Cruiser",
  "Blue Arrow", "Sri Krishna Travels", "KaveriGo", "Metro Voyager",
];
const types = ["AC Sleeper", "AC Seater", "Volvo Multi-Axle", "Non-AC Seater"];
const typeFare = { "AC Sleeper": 1.15, "AC Seater": 1, "Volvo Multi-Axle": 1.3, "Non-AC Seater": 0.75 };

// two departures per route per day: a morning one and a night one
const slots = [[7, 30], [21, 0]];

(async () => {
  await connectDB();

  // admin
  const email = process.env.ADMIN_EMAIL.toLowerCase();
  await Admin.findOneAndUpdate(
    { email },
    { email, passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12) },
    { upsert: true }
  );
  console.log(`Admin ready: ${email}`);

  // demo customer
  const demoEmail = (process.env.DEMO_USER_EMAIL || "user@busbook.com").toLowerCase();
  await User.findOneAndUpdate(
    { email: demoEmail },
    { name: "Demo Traveller", email: demoEmail, passwordHash: await bcrypt.hash(process.env.DEMO_USER_PASSWORD || "User@12345", 12) },
    { upsert: true }
  );
  console.log(`Demo customer ready: ${demoEmail}`);

  await Bus.deleteMany({});
  await Booking.deleteMany({});

  const buses = [];
  const now = new Date();
  for (let day = 0; day < 7; day++) {
    routes.forEach(([from, to, hours, price], i) => {
      slots.forEach(([h, m], s) => {
        const dep = new Date();
        dep.setDate(now.getDate() + day);
        dep.setHours(h + ((i + day) % 3), m, 0, 0);
        if (dep <= now) return; // skip departures already gone today

        const pick = (i + day + s * 3) % types.length;
        const type = types[pick];
        const total = 40;
        const takenCount = Math.min(total - 2, 4 + ((i * 7 + day * 5 + s * 11) % 26));
        const taken = new Set();
        while (taken.size < takenCount) taken.add(1 + Math.floor(Math.random() * total));

        buses.push({
          name: operators[(i + day + s * 2) % operators.length],
          from, to, type,
          price: Math.round((price * typeFare[type]) / 10) * 10,
          departure: dep,
          arrival: new Date(dep.getTime() + hours * 3600 * 1000),
          totalSeats: total,
          bookedSeats: [...taken],
        });
      });
    });
  }
  await Bus.insertMany(buses);
  console.log(`Inserted ${buses.length} buses across ${routes.length} routes`);

  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
