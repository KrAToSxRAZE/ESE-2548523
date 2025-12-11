
// seed.js

require('dotenv').config();
const db = require('./db'); 
const bcrypt = require('bcrypt');

// --- Sample Data ---
const usersData = [
    { username: 'GrokFan1', email: 'grok@ai.com', password: 'password', location_lat: 34.0522, location_long: -118.2437 }, // Los Angeles
    { username: 'X_MemeLord', email: 'x@ai.com', password: 'password', location_lat: 37.7749, location_long: -122.4194 }, // San Francisco
];

const memesData = [
    { title: 'The World Hunger Problem', caption: 'Grok solving world hunger with puns, because why not?', category: 'Grok', image_url: '/uploads/grok_puns.jpg' },
    { title: 'AI Overlord Commute', caption: 'When the robot uprising starts but you still have a 9-5 job.', category: 'xAI', image_url: '/uploads/ai_overlord.jpg' },
    { title: 'RizzGPT', caption: 'I asked the AI for a pickup line, and now I have a date.', category: 'AI', image_url: '/uploads/rizgpt.jpg' },
    { title: 'Future Tech', caption: 'My computer science degree finally paid off... in meme coin.', category: 'Futuristic', image_url: '/uploads/cs_meme.jpg' },
    { title: 'The Training Data', caption: 'The face the LLM makes when it realizes its training data is just Reddit.', category: 'Grok', image_url: '/uploads/training_data.jpg' },
    { title: 'Elon\'s Next Idea', caption: 'He\'s building a meme factory on Mars.', category: 'xAI', image_url: '/uploads/elon_mars.jpg' },
    { title: 'The Recursive Loop', caption: 'Debugging code after debugging the bug that fixed the first bug.', category: 'AI', image_url: '/uploads/recursive.jpg' },
    { title: 'Decentralized Dankness', caption: 'My new blockchain meme is unhackable and hilarious.', category: 'Futuristic', image_url: '/uploads/blockchain.jpg' },
];


const seedDatabase = async () => {
    try {
        console.log('--- Starting Database Seeding ---');

        // 1. Clear existing data
        await db.query('SET FOREIGN_KEY_CHECKS = 0');
        await db.query('TRUNCATE TABLE reactions');
        await db.query('TRUNCATE TABLE memes');
        await db.query('TRUNCATE TABLE users');
        await db.query('SET FOREIGN_KEY_CHECKS = 1');
        console.log('Existing tables cleared.');

        // 2. Seed Users
        const hashedUsers = await Promise.all(usersData.map(async (user) => {
            const hashedPassword = await bcrypt.hash(user.password, 10);
            const [result] = await db.query(
                'INSERT INTO users (username, email, password, location_lat, location_long) VALUES (?, ?, ?, ?, ?)',
                [user.username, user.email, hashedPassword, user.location_lat, user.location_long]
            );
            return { ...user, id: result.insertId };
        }));
        console.log(`Seeded ${hashedUsers.length} users.`);

        // 3. Seed Memes
        const uploader1Id = hashedUsers.find(u => u.username === 'GrokFan1').id;
        const uploader2Id = hashedUsers.find(u => u.username === 'X_MemeLord').id;

        const memeInsertPromises = memesData.map((meme, index) => {
            const uploaderId = index % 2 === 0 ? uploader1Id : uploader2Id;
            return db.query(
                'INSERT INTO memes (title, caption, image_url, category, uploader_id) VALUES (?, ?, ?, ?, ?)',
                [meme.title, meme.caption, meme.image_url, meme.category, uploaderId]
            );
        });
        const memeResults = await Promise.all(memeInsertPromises);
        const insertedMemes = memeResults.map(r => r[0].insertId);
        console.log(`Seeded ${insertedMemes.length} memes.`);

        // 4. Seed Reactions (Optional: To test 'trending' sort)
        // Add a lot of 'laugh' reactions to the first two memes to make them 'trending'
        await db.query('INSERT INTO reactions (meme_id, user_id, reaction_type) VALUES (1, ?, "laugh")', [uploader2Id]);
        await db.query('INSERT INTO reactions (meme_id, user_id, reaction_type) VALUES (1, ?, "laugh")', [uploader1Id]);
        await db.query('INSERT INTO reactions (meme_id, user_id, reaction_type) VALUES (2, ?, "laugh")', [uploader1Id]);
        console.log('Added initial reactions for trending sort testing.');

    } catch (error) {
        console.error('Database Seeding FAILED:', error);
    } finally {
        console.log('--- Database Seeding Finished ---');
        process.exit();
    }
};

seedDatabase();