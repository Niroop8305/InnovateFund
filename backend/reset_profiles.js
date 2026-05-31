import mongoose from "mongoose";
import dotenv from "dotenv";
import User from "./models/User.js";
import connectDB from "./config/database.js";

dotenv.config();

async function resetProfilePictures() {
  await connectDB();
  
  try {
    const result = await User.updateMany(
      { profilePicture: { $exists: true, $ne: "" } },
      { $unset: { profilePicture: "" } }
    );
    console.log(`Successfully reset profile pictures for ${result.modifiedCount} users.`);
  } catch (error) {
    console.error("Error resetting profile pictures:", error);
  } finally {
    mongoose.connection.close();
  }
}

resetProfilePictures();
