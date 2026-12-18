import mongoose, { Schema, Document } from 'mongoose';

export interface INotification extends Document {
  recipientId: string;
  senderId?: string;
  senderName?: string;
  senderImage?: string;
  type: 'poke' | 'feature';
  pokeTone?: 'praise' | 'nudge' | 'fire';
  title: string;
  message: string;
  read: boolean;
  createdAt: Date;
}

const NotificationSchema: Schema = new Schema(
  {
    recipientId: { type: String, required: true, index: true },
    senderId: { type: String },
    senderName: { type: String },
    senderImage: { type: String },
    type: { type: String, enum: ['poke', 'feature'], default: 'poke' },
    pokeTone: { type: String, enum: ['praise', 'nudge', 'fire'], default: 'praise' },
    title: { type: String, required: true },
    message: { type: String, required: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.Notification || mongoose.model<INotification>('Notification', NotificationSchema);
