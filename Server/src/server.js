import { createServer } from 'node:http';
import dotenv from 'dotenv';
import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { startAuctionLifecycleWorker } from './features/auction/auction.lifecycle.worker.js';
import { initSocket } from './socket/index.js';

dotenv.config();

const PORT = process.env.PORT || 3000;

const start = async () => {
    await connectDB();
    startAuctionLifecycleWorker();

    const server = createServer(app);
    initSocket(server);

    server.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });

    // Warm up the AI vision container so the first listing review doesn't hit a cold start
    const aiBase = (process.env.AI_SERVICE_URL || "https://bikia-ai.livelyplant-d5aa6c4e.francecentral.azurecontainerapps.io").replace(/\/+$/, "");
    fetch(`${aiBase}/health`, { signal: AbortSignal.timeout(5000) }).catch(() => fetch(aiBase, { signal: AbortSignal.timeout(5000) }).catch(() => {}));

    const shutdown = async () => {
        try {
            server.close();
            await disconnectDB();
        } finally {
            process.exit(0);
        }
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
};

start();
