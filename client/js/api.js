const API_URL = '/api';
export const socket = io(); // Connects to the host that serves the page

// Submit a new score (can still be kept if you want to store high scores in DB)
export async function submitScore(name, score) {
    try {
        await fetch(`${API_URL}/score`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, score })
        });
    } catch (err) {
        console.error('Error submitting score:', err);
    }
}

