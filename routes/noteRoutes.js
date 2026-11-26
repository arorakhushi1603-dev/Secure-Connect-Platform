
const express = require("express");
const { ObjectId } = require("mongodb");
const { getDB } = require("../config/db");
const { authenticateToken } = require("../middleware/auth");

const router = express.Router();

// CREATE NOTE
router.post("/", authenticateToken, async (req, res) => {
    try {
        const { title, content } = req.body;

        if (!title || !content) {
            return res.status(400).json({
                message: "Title and content required"
            });
        }

        const note = {
            userId: new ObjectId(req.user.id),
            title,
            content,
            createdAt: new Date()
        };

        const db = getDB();

        const result = await db.collection("notes")
            .insertOne(note);

        req.app.get("events").emit("noteCreated", {
            userId: req.user.id,
            title
        });

        res.status(201).json({
            message: "Note created successfully",
            noteId: result.insertedId
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// READ NOTES
router.get("/", authenticateToken, async (req, res) => {
    try {
        const db = getDB();

        const notes = await db.collection("notes")
            .find({
                userId: new ObjectId(req.user.id)
            })
            .toArray();

        res.json(notes);

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// UPDATE NOTE
router.put("/:id", authenticateToken, async (req, res) => {
    try {
        if (!ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid note ID"
            });
        }

        const { title, content } = req.body;

        if (!title || !content) {
            return res.status(400).json({
                message: "Title and content required"
            });
        }

        const db = getDB();

        const result = await db.collection("notes")
            .updateOne(
                {
                    _id: new ObjectId(req.params.id),
                    userId: new ObjectId(req.user.id)
                },
                {
                    $set: { title, content }
                }
            );

        if (result.matchedCount === 0) {
            return res.status(404).json({
                message: "Note not found"
            });
        }

        res.json({
            message: "Note updated successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// DELETE NOTE
router.delete("/:id", authenticateToken, async (req, res) => {
    try {
        if (!ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                message: "Invalid note ID"
            });
        }

        const db = getDB();

        const result = await db.collection("notes")
            .deleteOne({
                _id: new ObjectId(req.params.id),
                userId: new ObjectId(req.user.id)
            });

        if (result.deletedCount === 0) {
            return res.status(404).json({
                message: "Note not found"
            });
        }

        res.json({
            message: "Note deleted successfully"
        });

    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

module.exports = router;
