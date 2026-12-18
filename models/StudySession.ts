import mongoose, { Schema, Document } from 'mongoose';

export interface IStudySession extends Document {
  userId: string;
  contentId?: mongoose.Types.ObjectId | null; // Opcional para permitir entradas genéricas sem certificação
  taskLabel?: string;                         // Rótulo de exibição (ex: "Estudo Livre (Sem Certificação)")
  isGeneric?: boolean;
  durationInSeconds: number;
  createdAt: Date;
}

const StudySessionSchema: Schema = new Schema(
  {
    userId: { type: String, required: true },
    contentId: { type: Schema.Types.ObjectId, ref: 'Content', required: false, default: null },
    taskLabel: { type: String, trim: true },
    isGeneric: { type: Boolean, default: false },
    durationInSeconds: { type: Number, required: true },
  },
  { timestamps: true }
);

export default mongoose.models.StudySession || mongoose.model<IStudySession>('StudySession', StudySessionSchema);
