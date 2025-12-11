// routes/memes.js
const fs = require('fs/promises'); 
const path = require('path');
const express = require('express');
const router = express.Router();
const db = require('../db');
const protect = require('../middleware/auth'); 
const multer = require('multer');



const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        // Store files in the 'uploads/' directory
        cb(null, 'uploads/'); 
    },
    filename: (req, file, cb) => {
        // Use the original file name, but prepend a timestamp to prevent collisions
        cb(null, Date.now() + '-' + file.originalname);
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 } // Optional: limit to 5MB
});

router.put('/:id', protect, async (req, res) => {
    const memeId = req.params.id;
    const { title, caption, category } = req.body;
    const uploader_id = req.userId; // Enforced by 'protect' middleware

    // 1. Validation Checks
    if (!title || !caption || !category) {
        return res.status(400).json({ message: 'Title, caption, and category are required for updating.' });
    }
    if (caption.length > 140) {
        return res.status(400).json({ 
            message: `Caption must be 140 characters or less (current: ${caption.length}).` 
        });
    }

    try {
        // 2. Update the meme, ensuring the user is the original uploader (uploader_id = ?)
        const [result] = await db.query(
            'UPDATE memes SET title = ?, caption = ?, category = ? WHERE id = ? AND uploader_id = ?',
            [title, caption, category, memeId, uploader_id]
        );

        if (result.affectedRows === 0) {
            // This happens if the user ID doesn't match the uploader ID, or the meme ID is invalid.
            return res.status(404).json({ message: 'Meme not found or you are not authorized to edit this meme.' });
        }

        res.status(200).json({ 
            message: 'Meme updated successfully!', 
            memeId: memeId 
        });

    } catch (error) {
        console.error('Error updating meme:', error);
        res.status(500).json({ message: 'Server error while updating meme.' });
    }
});

// --- PROTECTED ROUTE: Delete Meme (DELETE /api/memes/:id) ---
router.delete('/:id', protect, async (req, res) => {
    const memeId = req.params.id;
    const uploader_id = req.userId;

    try {
        // 1. Get the image URL before deletion (to delete the file later)
        const [memeResult] = await db.query(
            'SELECT image_url FROM memes WHERE id = ? AND uploader_id = ?',
            [memeId, uploader_id]
        );
        const meme = memeResult[0];

        if (!meme) {
            return res.status(404).json({ message: 'Meme not found or you are not authorized to delete this meme.' });
        }

        const imagePath = meme.image_url;

        // 2. Delete the meme from the database
        const [deleteResult] = await db.query(
            'DELETE FROM memes WHERE id = ? AND uploader_id = ?',
            [memeId, uploader_id]
        );

        if (deleteResult.affectedRows === 0) {
            return res.status(500).json({ message: 'Meme could not be deleted from DB (unexpected error).' });
        }

        // 3. Delete the physical image file from the server's disk
        if (imagePath && imagePath.startsWith('/uploads/')) {
            // Construct the full local file path: /uploads/filename.jpg -> project_root/uploads/filename.jpg
            const fullPath = path.join(__dirname, '..', imagePath);
            await fs.unlink(fullPath).catch(err => {
                // Log the file deletion error but don't stop the API response
                console.error('File deletion warning:', fullPath, err.message);
            });
        }
        
        res.status(200).json({ 
            message: 'Meme and associated file deleted successfully!', 
            memeId: memeId 
        });

    } catch (error) {
        console.error('Error deleting meme:', error);
        res.status(500).json({ message: 'Server error while deleting meme.' });
    }
});

router.get('/nearby', protect, async (req, res) => {
    const user_id = req.userId;
    const MAX_DISTANCE_KM = 50; // Memes within 50 km distance

    try {
        // 1. Get the authenticated user's location
        const [userResult] = await db.query(
            'SELECT location_lat, location_long FROM users WHERE id = ?',
            [user_id]
        );

        const user = userResult[0];

        if (!user || user.location_lat === null || user.location_long === null) {
            return res.status(400).json({ message: 'User location not set. Please update your location first via /api/auth/location.' });
        }

        const { location_lat, location_long } = user;

        // 2. Query using Haversine formula to calculate distance in kilometers (R=6371)
        // The join ensures we only compare memes uploaded by users with a stored location.
        const nearbyQuery = `
            SELECT
                m.*,
                u.username AS uploader_username,
                COUNT(r.id) AS reaction_count,
                (
                    6371 * acos(
                        cos(radians(?)) * cos(radians(u.location_lat)) * cos(radians(u.location_long) - radians(?)) + 
                        sin(radians(?)) * sin(radians(u.location_lat))
                    )
                ) AS distance_km
            FROM memes m
            JOIN users u ON m.uploader_id = u.id
            LEFT JOIN reactions r ON m.id = r.meme_id
            WHERE u.location_lat IS NOT NULL AND u.location_long IS NOT NULL
            GROUP BY m.id
            HAVING distance_km < ?
            ORDER BY distance_km ASC
            LIMIT 20
        `;
        

        // Parameters: User Lat, User Long, User Lat, Max Distance
        const params = [location_lat, location_long, location_lat, MAX_DISTANCE_KM];

        const [memes] = await db.query(nearbyQuery, params);

        res.status(200).json({ 
            message: `Found ${memes.length} memes within ${MAX_DISTANCE_KM} km.`,
            memes: memes
        });

    } catch (error) {
        console.error('Error fetching nearby memes:', error);
        res.status(500).json({ message: 'Server error while fetching nearby memes.' });
    }
});


router.post('/', protect, upload.single('image'), async (req, res) => {
    // req.file contains information about the uploaded file
    // req.body contains the form text fields (title, caption, category)

    const { title, caption, category } = req.body;
    const uploader_id = req.userId; // Provided by the 'protect' middleware

    // Use the path where Multer saved the file as the image_url
    const image_url = req.file ? `/uploads/${req.file.filename}` : null; 

    // 1. Basic Validation
    if (!title || !caption || !category || !image_url) {
         // If validation fails, manually delete the uploaded file 
         // to prevent orphaned files. (Requires 'fs' module for robust handling)
         // For simplicity here, we focus on the database logic.
        return res.status(400).json({ 
            message: 'All fields (title, caption, category) and an image are required.' 
        });
    }

    // 2. Caption length validation (Twitter-style: max 140 chars)
    if (caption.length > 140) {
        return res.status(400).json({ 
            message: `Caption must be 140 characters or less (current: ${caption.length}).` 
        });
    }

    try {
        // 3. Insert meme data into the database
        const [result] = await db.query(
            'INSERT INTO memes (title, caption, image_url, category, uploader_id) VALUES (?, ?, ?, ?, ?)',
            [title, caption, image_url, category, uploader_id]
        );

        // 4. Success Response
        res.status(201).json({
            message: 'Meme uploaded successfully!',
            memeId: result.insertId,
            imagePath: image_url
        });

    } catch (error) {
        console.error('Meme upload error:', error);
        res.status(500).json({ message: 'Server error during meme creation.' });
    }
});

// Multer will be used in a later step for file uploads, we'll keep it commented for now.
// const multer = require('multer'); 
// const upload = multer({ dest: 'uploads/' });

// --- PUBLIC ROUTE: Fetch All Memes with Search/Filter (GET /api/memes) ---
router.get('/', async (req, res) => {
    // Extract query parameters for filtering and sorting
    const { 
        search, 
        category, 
        sort = 'created_at', // Default sort is by creation date
        order = 'DESC'       // Default order is descending (newest first)
    } = req.query;

    let query = `
        SELECT 
            m.*, 
            u.username as uploader_username,
            COUNT(r.id) as reaction_count
        FROM memes m
        JOIN users u ON m.uploader_id = u.id
        LEFT JOIN reactions r ON m.id = r.meme_id
    `;
    const params = [];
    const conditions = [];

    // 1. Search (Filter by title/caption, case-insensitive)
    if (search) {
        conditions.push(`(m.title LIKE ? OR m.caption LIKE ?)`);
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm);
    }

    // 2. Filter by Category
    if (category) {
        conditions.push(`m.category = ?`);
        params.push(category);
    }
    
    // Append WHERE clause if any conditions exist
    if (conditions.length > 0) {
        query += ' WHERE ' + conditions.join(' AND ');
    }

    // 3. Grouping and Sorting
    // We group by meme ID to count reactions for each meme
    query += ' GROUP BY m.id ';
    
    // Handle Sorting Logic
    let orderByColumn = 'm.created_at';
    let sortOrder = order.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    if (sort === 'trending') {
        // Sort by reactions count (most reactions first)
        orderByColumn = 'reaction_count'; 
    } else if (sort === 'title') {
        orderByColumn = 'm.title';
    } 
    // Note: If sort is 'created_at' (default), we use m.created_at

    query += ` ORDER BY ${orderByColumn} ${sortOrder}`;

    try {
        const [memes] = await db.query(query, params);
        
        // Success response
        res.status(200).json({ 
            count: memes.length,
            memes: memes
        });

    } catch (error) {
        console.error('Error fetching memes:', error);
        res.status(500).json({ message: 'Server error while retrieving memes.' });
    }
});




// --- PROTECTED ROUTE: Create New Meme (POST /api/memes) ---
// (Keep this route for future Multer integration)
router.post('/', protect, async (req, res) => {
    res.status(200).json({ 
        message: 'Meme upload placeholder route. Ready for Multer integration.', 
        userId: req.userId 
    });
});

module.exports = router;