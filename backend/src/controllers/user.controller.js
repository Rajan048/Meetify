import { User } from "../models/user.model.js";
import { Meeting } from "../models/meeting.models.js";
import bcrypt from "bcrypt";
import httpStatus from "http-status";
import crypto from "crypto";
import mongoose from "mongoose";
import { isValidRoomCode } from "./guest.controller.js";


const findUserByToken = (token) => {
    if (!token) return null;
    return User.findOne({ token });
};

const getOwnerId = (user) => user._id.toString();

const login = async (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
        return res.status(400).json({ message: "Please Provide" });
    }
    try {
        const user = await User.findOne({ username });
        if (!user) {
            return res
                .status(httpStatus.NOT_FOUND)
                .json({ message: "User not found" });
        }
        let isPasswordCorrect = await bcrypt.compare(password, user.password);
        if(isPasswordCorrect){
            let token = crypto.randomBytes(20).toString('hex');

            user.token = token;
            await user.save();
            return res.status(httpStatus.OK).json({ token: token });
        } else{
            return res.status(httpStatus.UNAUTHORIZED).json({message: "Invalid Username or Password"});
        }

    } catch (e) {
        return res.status(500).json({ message: `Something went wrong ${e}` });
    }
};

const register = async (req, res) => {
    const { name, username, password, email } = req.body;

    try {
        const existingUser = await User.findOne({ username });
        if (existingUser) {
            return res
                .status(httpStatus.FOUND)
                .json({ message: "User already exists" });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = new User({
            name: name,
            username: username,
            email: typeof email === "string" ? email.trim().toLowerCase() : "",
            password: hashedPassword,
        });

        await newUser.save();
        res.status(httpStatus.CREATED).json({ message: "User registered" });
    } catch (e) {
        res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Something went wrong ${e}` });
    }
};



const getUserHistory = async (req, res) => {
    const { token } = req.query;

    try {
        const user = await findUserByToken(token);
        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid token" });
        }

        const ownerId = getOwnerId(user);

        // One-time migration for history created by older versions that used username.
        await Meeting.updateMany(
            {
                isGuestRoom: { $ne: true },
                $or: [
                    { user_id: ownerId },
                    { legacy_user_id: user.username },
                    { user_id: user.username, legacy_user_id: null },
                ],
            },
            {
                $set: { user_id: ownerId, legacy_user_id: user.username },
            }
        );

        const meetings = await Meeting.find({
            isGuestRoom: { $ne: true },
            user_id: ownerId,
        }).sort({ date: -1 });

        res.json(meetings);
    } catch (e) {
        res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Something went wrong ${e}` });
    }
};

const addToHistory = async (req, res) => {
    const { token, meeting_code } = req.body;
    const normalizedCode = typeof meeting_code === "string" ? meeting_code.trim() : "";

    try {
        const user = await findUserByToken(token);
        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid token" });
        }
        if (!isValidRoomCode(normalizedCode)) {
            return res.status(httpStatus.BAD_REQUEST).json({ message: "Meeting code must be 3–64 letters, numbers, hyphens, or underscores." });
        }

        const ownerId = getOwnerId(user);
        await Meeting.updateOne(
            {
                isGuestRoom: { $ne: true },
                user_id: ownerId,
                meetingCode: normalizedCode,
            },
            {
                $set: {
                    user_id: ownerId,
                    legacy_user_id: user.username,
                    meetingCode: normalizedCode,
                    date: new Date(),
                },
                $setOnInsert: { isGuestRoom: false },
            },
            { upsert: true }
        );

        res.status(httpStatus.CREATED).json({ message: "Added code to history" });
    } catch (e) {
        res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Something went wrong ${e}` });
    }
};

const deleteAccount = async (req, res) => {
    const token = req.body?.token || req.headers.authorization?.replace(/^Bearer\s+/i, "");

    try {
        const user = await findUserByToken(token);
        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid token" });
        }

        const ownerId = getOwnerId(user);
        const session = await mongoose.startSession();

        try {
            await session.withTransaction(async () => {
                await Meeting.deleteMany(
                    {
                        isGuestRoom: { $ne: true },
                        $or: [
                            { user_id: ownerId },
                            { legacy_user_id: user.username },
                            { user_id: user.username },
                        ],
                    },
                    { session }
                );
                await User.deleteOne({ _id: user._id }, { session });
            });
        } catch (transactionError) {
            // Standalone MongoDB deployments do not support transactions. Fall back to
            // account-scoped cleanup only; never perform a collection-wide deletion.
            if (!mongoose.connection || mongoose.connection.readyState !== 1) {
                throw transactionError;
            }
            await Meeting.deleteMany({
                isGuestRoom: { $ne: true },
                $or: [
                    { user_id: ownerId },
                    { legacy_user_id: user.username },
                    { user_id: user.username },
                ],
            });
            await User.deleteOne({ _id: user._id });
        } finally {
            await session.endSession();
        }

        return res.status(httpStatus.OK).json({ message: "Account and meeting history deleted" });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Something went wrong ${e}` });
    }
};

const getCurrentUser = async (req, res) => {
    const token = String(
        req.query?.token
        || req.headers["x-user-token"]
        || req.headers.authorization?.replace(/^Bearer\s+/i, "")
        || ""
    ).trim();

    try {
        const user = await findUserByToken(token);
        if (!user) {
            return res.status(httpStatus.UNAUTHORIZED).json({ message: "Invalid token" });
        }
        return res.status(httpStatus.OK).json({
            id: user._id.toString(),
            name: user.name,
            username: user.username,
            email: typeof user.email === "string" ? user.email : "",
        });
    } catch (e) {
        return res.status(httpStatus.INTERNAL_SERVER_ERROR).json({ message: `Something went wrong ${e}` });
    }
};

export { login, register, getUserHistory, addToHistory, deleteAccount, getCurrentUser, findUserByToken };