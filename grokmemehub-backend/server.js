// server.js (updated with new routes)

require('dotenv').config();
const express = require('express');
const app = express();
const cors = require('cors'); // <--- 1. Import CORS
const PORT = process.env.PORT || 5000;

// Import database connection 
const db = require('./db');

app.use(cors({
    origin: 'http://localhost:3000', // Allow your React frontend
    credentials: true 
}));



// Import Routers
const authRoutes = require('./routes/auth');
const memeRoutes = require('./routes/memes');      // <-- NEW
const reactionRoutes = require('./routes/reactions'); // <-- NEW


// Middleware to parse JSON bodies
app.use(express.json());
app.use('/uploads', express.static('uploads'));
// Basic Test Route
app.get('/', (req, res) => {
  res.send('GrokMemeHub Backend Running!');
});

// --- Integrate ALL Routes ---
app.use('/api/auth', authRoutes);
app.use('/api/memes', memeRoutes);          // <-- NEW INTEGRATION
app.use('/api/reactions', reactionRoutes);  // <-- NEW INTEGRATION


app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});