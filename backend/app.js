const dotenv = require('dotenv');
dotenv.config();
const express = require('express');
const cors = require('cors');
const app = express();
const cookieParser = require('cookie-parser');
const connectToDb = require('./db/db');
const userRoutes = require('./routes/user.routes')
const captainRoutes = require('./routes/captain.routes')
// FIX: home screen calls /maps and /rides, but those routers were never mounted.
const mapRoutes = require('./routes/map.routes')
const rideRoutes = require('./routes/ride.routes')
const adminRoutes = require('./routes/admin.routes')


connectToDb();
app.use(cookieParser());

const allowedOrigins = (process.env.ADMIN_CORS_ORIGINS || 'http://localhost:5173').split(',').map(v => v.trim())
app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) return callback(null, true)
        return callback(new Error('Origin not allowed'))
    },
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/', (req, res) => {
    res.send('hello world');
});

app.use('/users', userRoutes);
app.use('/captains', captainRoutes);
app.use('/maps', mapRoutes);
app.use('/rides', rideRoutes);
app.use('/api/admin', adminRoutes);

module.exports = app;
