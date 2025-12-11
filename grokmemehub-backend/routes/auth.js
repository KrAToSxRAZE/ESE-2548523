// routes/auth.js

const express = require('express');
const router = express.Router();
const db = require('../db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const protect = require('../middleware/auth'); // <<< ADD THIS LINE



// Hashing configuration
const saltRounds = 10;
const JWT_SECRET = process.env.JWT_SECRET; 

// --- 1. Register Route (POST /api/auth/register) ---
router.post('/register', async (req, res) => {
    const { username, email, password } = req.body;

    if (!username || !email || !password) {
        return res.status(400).json({ message: 'All fields are required.' });
    }

    try {
        // Hash the password securely
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Insert user into the database
        const [result] = await db.query(
            'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
            [username, email, hashedPassword]
        );

        res.status(201).json({ 
            message: 'User registered successfully!', 
            userId: result.insertId 
        });

    } catch (error) {
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ message: 'Username or Email already in use.' });
        }
        console.error('Registration Error:', error);
        res.status(500).json({ message: 'Server error during registration.' });
    }
});


// --- 2. Login Route (POST /api/auth/login) ---
router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: 'Email and password are required.' });
    }

    try {
        // Find user by email
        const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
        const user = users[0];

        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }

        // Compare submitted password with stored hash
        const isMatch = await bcrypt.compare(password, user.password);

        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials.' });
        }

        // Generate JWT (payload includes user ID and username)
        const token = jwt.sign(
            { id: user.id, username: user.username },
            JWT_SECRET,
            { expiresIn: '1d' } // Token expires in 1 day
        );

        // Success response with token and user details
        res.status(200).json({
            message: 'Login successful!',
            token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email,
            }
        });

    } catch (error) {
        console.error('Login Error:', error);
        res.status(500).json({ message: 'Server error during login.' });
    }
});

router.put('/location',protect, async (req, res) => {
    const user_id = req.userId;
    const { location_lat, location_long } = req.body;

    // Validation check ensures they are actually passed as numbers (or convertible)
    if (typeof location_lat !== 'number' || typeof location_long !== 'number') {
        return res.status(400).json({ message: 'Latitude and Longitude must be valid numbers.' });
    }

    try {
        await db.query(
            'UPDATE users SET location_lat = ?, location_long = ? WHERE id = ?',
            [location_lat, location_long, user_id]
        );

        res.status(200).json({ message: 'User location updated successfully.' });

    } catch (error) {
        console.error('Error updating location:', error);
        res.status(500).json({ message: 'Server error while updating location.' });
    }
});


module.exports = router;