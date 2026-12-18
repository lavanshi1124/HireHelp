const mongoose = require("mongoose");

const userSchema  = new mongoose.Schema({
    username : {
        type: String,
        unique: [true, "username already exist"],
        required: true
    },
    email: {
        type:String,
        unique: [true,"email already taken"],
        required: true,
        lowercase: true,
        trim: true
    },
    password:{
        type:String,
        required: true,
    },
     tokenVersion: {
        type: Number,
        default: 0
    }
},{timestamps: true})

const userModel = mongoose.model("users",userSchema);
module.exports = userModel;