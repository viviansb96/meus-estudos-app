import mongoose, { Schema, Document } from 'mongoose';

export interface IUserProfile extends Document {
  userId: string;
  isPublic: boolean;
  participateInRanking: boolean;
}

const UserProfileSchema: Schema = new Schema(
  {
    userId: { type: String, required: true, unique: true, index: true },
    isPublic: { type: Boolean, default: false },
    participateInRanking: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.UserProfile || mongoose.model<IUserProfile>('UserProfile', UserProfileSchema);
