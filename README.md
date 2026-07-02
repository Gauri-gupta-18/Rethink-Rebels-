# Dodge & Survive

A full-stack, browser-based 2D survival game built with:
- **Frontend**: Phaser 3, HTML5, CSS3, JavaScript (ES6 Modules)
- **Backend**: Node.js, Express.js
- **Database**: RethinkDB (with real-time Changefeeds via Socket.io)

## Gameplay
- **Controls**: Use `W`, `A`, `S`, `D` to move your blue circle.
- **Goal**: Avoid the red enemy circles that spawn from the edges and follow you.
- **Difficulty**: Every 10 seconds, enemies get faster and spawn more frequently.
- **Leaderboard**: Compete for the top 10 highest survival times!

## Requirements
- **Node.js**: v14+ recommended
- **RethinkDB**: Must be installed and running locally on the default port `28015`.

## Installation & Setup

1. **Start RethinkDB**
   Open a terminal and start your local RethinkDB server:
   ```bash
   rethinkdb
   ```
   *(Ensure it is running and accessible at `localhost:28015`)*

2. **Install Dependencies**
   Open a new terminal in the project root directory and run:
   ```bash
   npm install
   ```

3. **Start the Game Server**
   To start the development server (which automatically initializes the database tables and starts serving the game):
   ```bash
   npm run dev
   ```

4. **Play**
   Open your browser and navigate to:
   https://particles-taught-cpu-simply.trycloudflare.com
## Features Showcased
- **Clean Architecture**: Separation of client and server code, ES modules for Phaser scenes.
- **Real-time Leaderboard**: Uses RethinkDB Changefeeds broadcasted via Socket.io. If another player beats a high score, your leaderboard updates instantly without a page refresh.
- **Modern UI**: Clean DOM integration over the Phaser canvas with modern typography and styling.
