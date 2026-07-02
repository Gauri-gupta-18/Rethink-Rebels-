const { getConnection, r } = require('./rethinkdb');

async function initLiveLeaderboard(io) {
    let conn = null;
    try {
        conn = await getConnection();

        // Listen for changes on the 'scores' table
        const cursor = await r.table('scores')
            .orderBy({ index: r.desc('score') })
            .limit(10)
            .changes()
            .run(conn);

        cursor.each(async (err, row) => {
            if (err) {
                console.error('Changefeed error:', err);
                return;
            }

            // Whenever there's a change in the top 10, requery the top 10
            // (Alternatively, we could do client-side merging, but for top 10, requerying is trivial)
            try {
                // Since this runs for any change in the top 10, we'll fetch the current top 10
                // to broadcast to all clients.
                // Re-establish connection just for the query to prevent overlapping issues
                // with the changefeed cursor connection, though usually fine.
                const tempConn = await getConnection();
                const currentCursor = await r.table('scores')
                    .orderBy({ index: r.desc('score') })
                    .limit(10)
                    .run(tempConn);
                    
                const topScores = await currentCursor.toArray();
                
                const result = topScores.map(s => ({
                    name: s.playerName,
                    score: s.score
                }));

                // Broadcast to all connected socket.io clients
                io.emit('leaderboard_update', result);
                
                tempConn.close();
            } catch (queryErr) {
                console.error('Error fetching updated leaderboard:', queryErr);
            }
        });

        console.log('Live leaderboard changefeed initialized.');
    } catch (err) {
        console.error('Error initializing live leaderboard:', err);
    }
}

module.exports = { initLiveLeaderboard };
