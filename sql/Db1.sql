-- SQL Script to create the database and tables for GrokMemeHub

-- 1. Create the Database
CREATE DATABASE IF NOT EXISTS grokmemehub_db;
USE grokmemehub_db;

-- 2. Create 'users' table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(255) UNIQUE NOT NULL,
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL, -- Will store bcrypt hash
    location_lat DECIMAL(10, 8) NULL,
    location_long DECIMAL(11, 8) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Create 'memes' table
CREATE TABLE IF NOT EXISTS memes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    caption VARCHAR(140) NOT NULL,
    image_url VARCHAR(255) NOT NULL,
    category VARCHAR(50) NOT NULL, -- e.g., AI/Grok/xAI/Futuristic
    uploader_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (uploader_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. Create 'reactions' table
CREATE TABLE IF NOT EXISTS reactions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    meme_id INT NOT NULL,
    user_id INT NOT NULL,
    reaction_type VARCHAR(50) NOT NULL, -- e.g., laugh/robot/think
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (meme_id) REFERENCES memes(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    -- Ensure a user can only react once to a specific meme with a specific type
    UNIQUE KEY user_meme_reaction (meme_id, user_id, reaction_type)
);

-- SQL Script for Optimization (Run this once)

-- Index on title/caption for faster searching
CREATE FULLTEXT INDEX idx_search ON memes (title, caption);

-- Index on category for faster filtering
CREATE INDEX idx_category ON memes (category);

-- Index on user locations for faster nearby queries
CREATE INDEX idx_location ON users (location_lat, location_long);

-- Index on meme_id and user_id for fast reaction lookups and deletion
CREATE INDEX idx_reaction_lookup ON reactions (meme_id, user_id);