import mongoose, { Schema, Types } from "mongoose";

export interface IContact {
  userId: Types.ObjectId;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  notes?: string;
  metAt?: string;
  tags?: string[];
}

const contactSchema = new Schema<IContact>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 40 },
    company: { type: String, trim: true, maxlength: 120 },
    notes: { type: String, trim: true, maxlength: 5000 },
    metAt: { type: String, trim: true, maxlength: 500 },
    tags: [{ type: String, trim: true, maxlength: 30 }]
  },
  { timestamps: true }
);

export const Contact = mongoose.models.Contact ?? mongoose.model<IContact>("Contact", contactSchema);
