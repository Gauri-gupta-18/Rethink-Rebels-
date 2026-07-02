const r = require('rethinkdb');

const DB_NAME = 'dodge_survive';

async function initDB() {
    let conn = null;
    try {
        conn = await r.connect({ host: 'localhost', port: 28015 });
        
        // Create database if it doesn't exist
        const dbList = await r.dbList().run(conn);
        if (!dbList.includes(DB_NAME)) {
            console.log(`Creating database ${DB_NAME}...`);
            await r.dbCreate(DB_NAME).run(conn);
        }

        conn.use(DB_NAME);

        // Create tables if they don't exist
        const tableList = await r.tableList().run(conn);
        
        if (!tableList.includes('players')) {
            console.log('Creating table "players"...');
            await r.tableCreate('players', { primaryKey: 'name' }).run(conn);
        }

        if (!tableList.includes('scores')) {
            console.log('Creating table "scores"...');
            await r.tableCreate('scores').run(conn);
            // Create a secondary index for fast sorting by score
            await r.table('scores').indexCreate('score').run(conn);
            await r.table('scores').indexWait('score').run(conn);
        }

        console.log('RethinkDB initialization complete.');
        return conn;
    } catch (err) {
        console.error('Error initializing RethinkDB:', err);
        throw err; // Fail fast if DB isn't available
    }
}

// Reusable connection factory for API routes
async function getConnection() {
    return await r.connect({ host: 'localhost', port: 28015, db: DB_NAME });
}

module.exports = {
    initDB,
    getConnection,
    r,
    DB_NAME
};
