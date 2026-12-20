import mongoose, { HydratedDocument, Model, Schema } from "mongoose";
import bcrypt from "bcryptjs";

export interface IUser {
  name: string;
  email: string;
  passwordHash: string;
  comparePassword(candidate: string): Promise<boolean>;
}

type UserModel = Model<IUser>;

const userSchema = new Schema<IUser, UserModel>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, minlength: 8, select: false }
  },
  { timestamps: true }
);

userSchema.pre("save", async function () {
  if (this.isModified("passwordHash")) this.passwordHash = await bcrypt.hash(this.passwordHash, 12);
});

userSchema.methods.comparePassword = function (candidate: string): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash);
};

export type UserDocument = HydratedDocument<IUser>;
export const User = mongoose.models.User ?? mongoose.model<IUser, UserModel>("User", userSchema);
