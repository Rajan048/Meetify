import mongoose, { Schema } from "mongoose";

const meetingSchema = new Schema({
  // Registered-user owner (legacy / existing behavior)
  user_id: {
    type: String,
  },
  meetingCode: {
    type: String,
    required: true,
    index: true,
  },
  date: {
    type: Date,
    default: Date.now,
    required: true,
  },

  // Guest meeting support (additive; does not affect existing registered-user history)
  isGuestRoom: {
    type: Boolean,
    default: false,
  },
  hostUserId: {
    type: String,
    default: null,
  },
  hostGuestName: {
    type: String,
    default: null,
  },
  hostGuestTokenHash: {
    type: String,
    default: null,
  },
  guestSessionCreatedAt: {
    type: Date,
    default: null,
  },
  active: {
    type: Boolean,
    default: true,
  },
  expiresAt: {
    type: Date,
    default: null,
    index: true,
  },
  waitingRoomEnabled: {
    type: Boolean,
    default: false,
  },
  passcodeHash: {
    type: String,
    default: null,
  },
  removedGuestNames: {
    type: [String],
    default: [],
  },
});

const Meeting = mongoose.model("Meeting", meetingSchema);

export { Meeting };
