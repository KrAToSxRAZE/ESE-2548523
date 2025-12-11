// routes/reactions.js

const express = require('express');
const router = express.Router();
const db = require('../db');
const protect = require('../middleware/auth'); 

// --- PROTECTED ROUTE: Add Reaction (POST /api/reactions) ---
router.post('/', protect, async (req, res) => {
    const { meme_id, reaction_type } = req.body;
    const user_id = req.userId; // From the protect middleware

    if (!meme_id || !reaction_type) {
        return res.status(400).json({ message: 'Meme ID and reaction type are required.' });
    }

    // Validation for reaction types
    const validReactions = ['laugh', 'robot', 'think', 'shrug'];
    if (!validReactions.includes(reaction_type)) {
        return res.status(400).json({ message: 'Invalid reaction type. Must be one of: laugh, robot, think, shrug.' });
    }

    try {
        // Use INSERT IGNORE to prevent duplicate reactions from the same user on the same meme with the same type
        const [result] = await db.query(
            'INSERT IGNORE INTO reactions (meme_id, user_id, reaction_type) VALUES (?, ?, ?)',
            [meme_id, user_id, reaction_type]
        );

        if (result.affectedRows === 0) {
            return res.status(200).json({ message: 'Reaction already exists (no change).' });
        }

        res.status(201).json({ 
            message: 'Reaction added successfully!', 
            reactionId: result.insertId 
        });

    } catch (error) {
        console.error('Error adding reaction:', error);
        res.status(500).json({ message: 'Server error while adding reaction.' });
    }
});

// --- PROTECTED ROUTE: Remove Reaction (DELETE /api/reactions/:memeId) ---
// NOTE: This implementation removes ALL reactions by the user on the given meme.
router.delete('/:memeId', protect, async (req, res) => {
    const meme_id = req.params.memeId;
    const user_id = req.userId;

    // Optional: If you want to delete a specific type of reaction, use req.query.reaction_type 
    // and modify the SQL WHERE clause. This version removes all user reactions for the meme ID.

    try {
        const [result] = await db.query(
            'DELETE FROM reactions WHERE meme_id = ? AND user_id = ?',
            [meme_id, user_id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Reaction not found for this user/meme.' });
        }

        res.status(200).json({ 
            message: 'Reaction(s) removed successfully!', 
            deletedCount: result.affectedRows 
        });

    } catch (error) {
        console.error('Error removing reaction:', error);
        res.status(500).json({ message: 'Server error while removing reaction.' });
    }
});

module.exports = router;