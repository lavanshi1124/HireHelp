const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors")

const app = express();

app.use(express.json());
app.use(cookieParser());

const allowedOrigins = [
    "https://hire-help-phi.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    ...(process.env.CORS_ORIGINS || "")
        .split(",")
        .map((origin) => origin.trim().replace(/\/$/, ""))
        .filter(Boolean)
];

app.use(cors({
    origin: (origin, callback) => {
        // Allow non-browser requests (curl, server-to-server) that send no Origin header
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true)
        }
        return callback(null, false)
    },
    credentials: true
}));


const authRouter = require("./routes/auth_routes");
const interviewRouter = require("./routes/interview.routes")

app.use("/api/auth", authRouter);
app.use("/api/interview", interviewRouter)

app.use((error, req, res, next) => {
    if (error.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({ message: "Resume must be 3MB or smaller." })
    }

    if (error.message === "Only PDF resume files are supported.") {
        return res.status(400).json({ message: error.message })
    }

    if (error.code === "LIMIT_UNEXPECTED_FILE") {
        return res.status(400).json({ message: 'Unexpected file field. Upload the PDF using the "resume" field.' })
    }

    if (error.name === "MulterError") {
        return res.status(400).json({ message: error.message })
    }

    console.error(error)

    return res.status(error.status || 500).json({
        message: error.message || "Internal server error"
    })
})


module.exports = app;
