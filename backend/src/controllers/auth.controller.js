const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const userModel = require("../models/user_model");
const bcrypt = require("bcryptjs");
const tokenBlacklistModel = require("../models/blacklist.model");

// The frontend (Vercel) and API (Render) are different sites, so the cookie
// must be SameSite=None; Secure in production or browsers drop it.
const isProduction = process.env.NODE_ENV === "production";
const baseCookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? "none" : "lax",
    path: "/"
};

function setTokenCookie(res, token) {
    res.cookie("token", token, { ...baseCookieOptions, maxAge: 24 * 60 * 60 * 1000 });
}
async function registerUserController(req,res){
    if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({
            message: "Database is unavailable. Please check the MongoDB connection."
        });
    }

    const {username,email,password} = req.body;
    if(!username || !email || !password){
        return res.status(400).json({message:"All fields are required"})
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        return res.status(500).json({ message: "JWT secret is not configured" });
    }

    const isUserAlreadyExists = await userModel.findOne({
        $or: [ { username }, { email } ]
    })

    if (isUserAlreadyExists) {
        return res.status(400).json({
            message: "Account already exists with this email address or username"
        })
    }

    const hash = await bcrypt.hash(password, 10)

    const user = await userModel.create({
        username,
        email,
        password: hash
    })




   const token = jwt.sign(
    {
        id: user._id,
        username: user.username,
        tokenVersion: user.tokenVersion
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
);

setTokenCookie(res, token);

    res.status(201).json({
        message: "User registered successfully",
        user: {
            id: user._id,
            username: user.username,
            email: user.email
        }
    })

}


async function loginUserController(req, res) {
    if (mongoose.connection.readyState !== 1) {
        return res.status(503).json({
            message: "Database is unavailable. Please check the MongoDB connection."
        });
    }

    const { email, password } = req.body

    if (typeof email !== "string" || typeof password !== "string" || !email || !password) {
        return res.status(400).json({ message: "Email and password are required" })
    }

    const jwtSecret = process.env.JWT_SECRET;
    if (!jwtSecret) {
        return res.status(500).json({ message: "JWT secret is not configured" });
    }

    const user = await userModel.findOne({ email })

    if (!user) {
        return res.status(400).json({
            message: "Invalid email or password"
        })
    }

    const isPasswordValid = await bcrypt.compare(password, user.password)

    if (!isPasswordValid) {
        return res.status(400).json({
            message: "Invalid email or password"
        })
    }





    const token = jwt.sign(
    {
        id: user._id,
        username: user.username,
        tokenVersion: user.tokenVersion
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
);

setTokenCookie(res, token); 
    res.status(200).json({
        message: "User loggedIn successfully.",
        user: {
            id: user._id,
            username: user.username,
            email: user.email
        }
    })
}




async function logoutUserController(req, res) {

    const token = req.cookies?.token;

    if (token) {
        await tokenBlacklistModel.create({ token });
    }

    res.clearCookie("token", baseCookieOptions);

    return res.status(200).json({
        message: "Logged out successfully."
    });
}


async function getMeController(req, res) {
    if (!req.user || !req.user.id) {
        return res.status(401).json({ message: "Unauthorized" })
    }

    const user = await userModel.findById(req.user.id)

    if (!user) {
        return res.status(404).json({ message: "User not found" })
    }

    res.status(200).json({
        message: "User details fetched successfully",
        user: {
            id: user._id,
            username: user.username,
            email: user.email
        }
    })

}



module.exports = {
    registerUserController,
    loginUserController,
    logoutUserController,
    getMeController
}

