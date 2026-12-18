const mongoose = require('mongoose');

async function connectToDB(){
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    const mongoUri = process.env.MONGO_URI;

    if (!mongoUri) {
        throw new Error("MONGO_URI is not set.");
    }

    try {
        await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5000 });
        console.log('Connected to Database');
        return mongoose.connection;
    }
    catch(err){
        throw new Error(`Database connection failed: ${err.message}`);
    }
}

module.exports = connectToDB;