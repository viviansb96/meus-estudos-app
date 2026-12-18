import mongoose, { Schema, Document } from 'mongoose';

export interface IContent extends Document {
  name: string;
  categoryId: mongoose.Types.ObjectId;
  userId: string;
  startDate: Date;
  endDate?: Date;
  certificationDate?: Date;
  expirationDate?: Date;
  investment?: number;
  manualHours?: number;
  status?: string;
  isPrivateOnProfile?: boolean; // Permite ocultar uma certificação concluída específica do Perfil Público
}

const ContentSchema: Schema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    userId: { type: String, required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    certificationDate: { type: Date },
    expirationDate: { type: Date },
    investment: { type: Number, default: 0 },
    manualHours: { type: Number, default: 0 },
    status: { type: String, default: 'Em Andamento' },
    isPrivateOnProfile: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export default mongoose.models.Content || mongoose.model<IContent>('Content', ContentSchema);
