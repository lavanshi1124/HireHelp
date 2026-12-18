const jwt = require("jsonwebtoken");
const userModel = require("../models/user_model");
const tokenBlacklistModel = require("../models/blacklist.model");

async function authUser(req, res, next) {

    try {
        const token = req.cookies?.token;

        if (!token) {
            return res.status(401).json({
                message: "Authentication required."
            });
        }

        const blacklisted = await tokenBlacklistModel.findOne({
            token
        });

        if (blacklisted) {
            return res.status(401).json({
                message: "Session has expired."
            });
        }

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        const user = await userModel.findById(decoded.id);

        if (!user || user.tokenVersion !== decoded.tokenVersion) {
            return res.status(401).json({
                message: "Invalid session."
            });
        }

        req.user = {
            id: user._id,
            username: user.username,
            email: user.email
        };

        next();

    } catch (error) {
        return res.status(401).json({
            message: "Unauthorized. Please login again."
        });
    }
}

module.exports = { authUser };