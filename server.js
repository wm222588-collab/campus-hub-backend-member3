const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '123456',
    database: 'campus_hub'
});

app.get('/timetable', async (req, res) => {
    try {
        const [rows] = await pool.query(
            "SELECT t.id, c.code AS course_code, c.name AS course_name, t.day_of_week, t.start_time, t.end_time, t.location, t.slot_type FROM timetable_slots t JOIN courses c ON t.course_id = c.id ORDER BY FIELD(t.day_of_week, 'Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'), t.start_time"
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.get('/events', async (req, res) => {
    try {
        const [rows] = await pool.query(
            "SELECT e., u.name AS creator_name, (SELECT COUNT() FROM event_rsvps r WHERE r.event_id = e.id AND r.status = 'going') AS going_count FROM events e LEFT JOIN users u ON e.created_by = u.id ORDER BY e.event_date ASC"
        );
        res.json(rows);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/events', async (req, res) => {
    const { title, description, event_date, location, created_by } = req.body;
    if (!title || !event_date || !location) {
        return res.status(400).json({ error: 'Title, event_date, and location are required' });
    }
    try {
        const [result] = await pool.query(
            'INSERT INTO events (title, description, event_date, location, created_by) VALUES (?, ?, ?, ?, ?)',
            [title, description || '', event_date, location, created_by || 1]
        );
        res.status(201).json({ id: result.insertId, message: 'Event created successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.put('/events/:id', async (req, res) => {
    const { title, description, event_date, location } = req.body;
    try {
        await pool.query(
            'UPDATE events SET title = ?, description = ?, event_date = ?, location = ? WHERE id = ?',
            [title, description, event_date, location, req.params.id]
        );
        res.json({ message: 'Event updated successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.delete('/events/:id', async (req, res) => {
    try {
        await pool.query('DELETE FROM events WHERE id = ?', [req.params.id]);
        res.json({ message: 'Event deleted successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

app.post('/events/:id/rsvp', async (req, res) => {
    const { user_id, status } = req.body;
    if (!user_id || !['going', 'not_going'].includes(status)) {
        return res.status(400).json({ error: 'Valid user_id and status (going/not_going) are required' });
    }
    try {
        await pool.query(
            'INSERT INTO event_rsvps (event_id, user_id, status) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE status = VALUES(status)',
            [req.params.id, user_id, status]
        );
        res.json({ message: 'RSVP updated to ' + status });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

const PORT = 3000;
app.listen(PORT, () => {
    console.log('Server is running on http://localhost:' + PORT);
});