import mongoose from "mongoose";

let _memoryServer = null;

export const connectDB = async () => {
    const uri = process.env.MONGO_URI;

    if (uri) {
        try {
            // Try connecting to the configured URI first
            await mongoose.connect(uri);
            console.log("MongoDB connected");
            return;
        } catch (err) {
            console.error("Primary MongoDB connection failed:", err.message || err);
            // fall through to try the memory server fallback
        }
    } else {
        console.warn("MONGO_URI not set — will attempt in-memory fallback.");
    }

    // Fallback: start an in-memory MongoDB instance (dev-only)
    try {
        // dynamic import so project can still run if package not installed
        const { MongoMemoryServer } = await import("mongodb-memory-server");
        _memoryServer = await MongoMemoryServer.create();
        const memUri = _memoryServer.getUri();
        console.log("In-memory MongoDB URI:", memUri);

        await mongoose.connect(memUri);
        console.log("Connected to in-memory MongoDB (mongodb-memory-server)");
        return;
    } catch (memErr) {
        console.error(
            "In-memory MongoDB fallback failed. Install 'mongodb-memory-server' or provide a reachable MONGO_URI.",
            memErr.message || memErr
        );
        throw memErr;
    }
};

export const stopMemoryServer = async () => {
    try {
        await mongoose.disconnect();
        if (_memoryServer) await _memoryServer.stop();
    } catch (e) {
        // ignore
    }
};