const express = require('express');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

const DB_FILE = path.join(__dirname, 'db.json');

function readDB() {
  try {
    const raw = fs.readFileSync(DB_FILE);
    return JSON.parse(raw);
  } catch (e) {
    return { hotels: [], destinations: [], settings: {} };
  }
}

function writeDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function id() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2,8);
}

app.get('/api/ping', (req,res) => res.json({ ok: true }));

// Destinations
app.get('/api/destinations', (req,res) => {
  const db = readDB();
  res.json(db.destinations);
});
app.post('/api/destinations', (req,res) => {
  const db = readDB();
  const d = req.body;
  if (!d.name) return res.status(400).json({ error: 'name required' });
  d.id = id();
  db.destinations.push(d);
  writeDB(db);
  res.json(d);
});

// Hotels
app.get('/api/hotels', (req,res) => {
  const db = readDB();
  res.json(db.hotels);
});
app.post('/api/hotels', (req,res) => {
  const db = readDB();
  const h = req.body;
  if (!h.name || !h.destinationId) return res.status(400).json({ error: 'name and destinationId required' });
  h.id = id();
  h.createdAt = new Date().toISOString();
  db.hotels.push(h);
  writeDB(db);
  res.json(h);
});

// Bulk DB update
app.post('/api/db', (req,res) => {
  const db = readDB();
  const merged = { ...db, ...req.body };
  writeDB(merged);
  res.json(merged);
});

// Calculate tour package (basic example)
app.post('/api/calculate', (req,res) => {
  const db = readDB();
  const { hotelId, nights, adults, children } = req.body;
  const hotel = db.hotels.find(h => h.id === hotelId);
  if (!hotel) return res.status(400).json({ error: 'hotel not found' });
  const basePrice = Number(hotel.price || 0); // per adult per night
  const stars = Number(hotel.stars || 3);
  const starMultiplier = 1 + (stars - 3) * 0.15;
  const adultsCount = Number(adults || 0);
  const childrenCount = Number(children || 0);
  const childPrice = hotel.childPrice !== undefined ? Number(hotel.childPrice) : basePrice * 0.5;
  const total = +(basePrice * starMultiplier * adultsCount * nights + childPrice * childrenCount * nights).toFixed(2);
  res.json({
    hotel: { id: hotel.id, name: hotel.name, stars: hotel.stars },
    nights, adults: adultsCount, children: childrenCount, total
  });
});

// Serve admin and search pages
app.get('/', (req,res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));
app.get('/admin', (req,res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('Server running on port', PORT));
