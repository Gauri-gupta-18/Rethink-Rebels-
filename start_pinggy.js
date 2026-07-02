const { spawn } = require('child_process');
const fs = require('fs');
const out = fs.openSync('pinggy.log', 'w');
const child = spawn('ssh', ['-o', 'StrictHostKeyChecking=no', '-tt', '-p', '443', '-R0:localhost:3000', 'a.pinggy.io'], {
    stdio: ['ignore', out, out]
});
console.log("Pinggy started. Check pinggy.log for URL.");
