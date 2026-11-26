
require("dotenv").config();

const express = require("express");
const http = require("http");
const jwt = require("jsonwebtoken");
const { Server } = require("socket.io");
const { EventEmitter } = require("events");

const { connectDB, getDB } = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const noteRoutes = require("./routes/noteRoutes");

const {
    authenticateToken,
    authorizeRole
} = require("./middleware/auth");

const app = express();
const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, {
    cors: {
        origin: "*"
    }
});

// Middleware
app.use(express.json());

// Homepage route
app.get("/", (req, res) => {
    res.send("Secure Connect Platform Backend is Running Successfully!");
});

// EventEmitter setup
const events = new EventEmitter();

app.set("events", events);

events.on("userRegistered", (data) => {
    console.log("EVENT: New user registered:", data.email);
});

events.on("noteCreated", (data) => {
    console.log("EVENT: New note created:", data.title);
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Notes routes
app.use("/api/notes", noteRoutes);

// Protected profile route
app.get("/api/profile", authenticateToken, (req, res) => {
    res.json({
        message: "Protected profile accessed",
        user: req.user
    });
});

// Admin route
app.get(
    "/api/admin",
    authenticateToken,
    authorizeRole("admin"),
    (req, res) => {
        res.json({
            message: "Welcome Admin"
        });
    }
);

// Socket.IO JWT authentication
io.use((socket, next) => {
    const token = socket.handshake.auth.token;

    if (!token) {
        return next(new Error("Authentication required"));
    }

    try {
        socket.user = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        next();
    } catch (error) {
        next(new Error("Invalid token"));
    }
});

// Real-time chat
io.on("connection", (socket) => {
    console.log("User connected:", socket.user.email);

    socket.on("chatMessage", async (message) => {
        try {
            if (
                typeof message !== "string" ||
                !message.trim() ||
                message.length > 1000
            ) {
                return;
            }

            const chatMessage = {
                senderId: socket.user.id,
                sender: socket.user.email,
                message: message.trim(),
                createdAt: new Date()
            };

            const db = getDB();

            await db.collection("messages").insertOne(chatMessage);

            io.emit("chatMessage", chatMessage);

        } catch (error) {
            console.error("Chat error:", error);
            socket.emit("chatError", "Message could not be saved");
        }
    });

    socket.on("disconnect", () => {
        console.log("User disconnected:", socket.user.email);
    });
});

// Start server
async function startServer() {
    try {
        await connectDB();

        const PORT = process.env.PORT || 5000;

        server.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
            console.log("Socket.IO chat is ready");
        });

    } catch (error) {
        console.error("Server startup failed:", error);
        process.exit(1);
    }
}

startServer();
