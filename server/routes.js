const express = require('express');
const { getConnection, r, DB_NAME } = require('./rethinkdb');

const router = express.Router();

// POST /score
router.post('/score', async (req, res) => {
    let conn = null;
    try {
        const { name, score } = req.body;
        if (!name || typeof score !== 'number') {
            return res.status(400).json({ error: 'Name and score are required.' });
        }

        conn = await getConnection();

        // 1. Insert score into 'scores' table
        const timestamp = new Date();
        await r.table('scores').insert({
            playerName: name,
            score: score,
            timestamp: timestamp
        }).run(conn);

        // 2. Update player's high score in 'players' table
        const playerRecord = await r.table('players').get(name).run(conn);
        if (!playerRecord) {
            await r.table('players').insert({
                name: name,
                highScore: score
            }).run(conn);
        } else if (score > playerRecord.highScore) {
            await r.table('players').get(name).update({
                highScore: score
            }).run(conn);
        }

        res.status(200).json({ success: true });
    } catch (err) {
        console.error('Error in /score:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    } finally {
        if (conn) conn.close();
    }
});

// GET /leaderboard
router.get('/leaderboard', async (req, res) => {
    let conn = null;
    try {
        conn = await getConnection();
        
        // Get top 10 scores
        const cursor = await r.table('scores')
            .orderBy({ index: r.desc('score') })
            .limit(10)
            .run(conn);
            
        const topScores = await cursor.toArray();
        
        // Map to format requested: { name, score }
        const result = topScores.map(s => ({
            name: s.playerName,
            score: s.score
        }));

        res.status(200).json(result);
    } catch (err) {
        console.error('Error in /leaderboard:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    } finally {
        if (conn) conn.close();
    }
});

// GET /player/:name
router.get('/player/:name', async (req, res) => {
    let conn = null;
    try {
        const name = req.params.name;
        conn = await getConnection();
        
        const playerRecord = await r.table('players').get(name).run(conn);
        if (!playerRecord) {
            // Return defaults if not found
            return res.status(200).json({ name, highScore: 0, achievements: [] });
        }
        
        res.status(200).json({
            name: playerRecord.name,
            highScore: playerRecord.highScore || 0,
            achievements: playerRecord.achievements || []
        });
    } catch (err) {
        console.error('Error fetching player:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    } finally {
        if (conn) conn.close();
    }
});

// POST /player/:name/achievement
router.post('/player/:name/achievement', async (req, res) => {
    let conn = null;
    try {
        const name = req.params.name;
        const { achievementId } = req.body;
        
        if (!achievementId) return res.status(400).json({ error: 'achievementId required' });

        conn = await getConnection();
        
        const playerRecord = await r.table('players').get(name).run(conn);
        
        if (!playerRecord) {
            // Create player if they don't exist
            await r.table('players').insert({
                name: name,
                highScore: 0,
                achievements: [achievementId]
            }).run(conn);
        } else {
            const currentAch = playerRecord.achievements || [];
            if (!currentAch.includes(achievementId)) {
                await r.table('players').get(name).update({
                    achievements: r.row('achievements').default([]).setInsert(achievementId)
                }).run(conn);
            }
        }
        
        res.status(200).json({ success: true });
    } catch (err) {
        console.error('Error adding achievement:', err);
        res.status(500).json({ error: 'Internal Server Error' });
    } finally {
        if (conn) conn.close();
    }
});

module.exports = router;
