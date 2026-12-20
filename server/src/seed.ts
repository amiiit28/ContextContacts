import mongoose from "mongoose";
import { config } from "./config";
import { User } from "./models/User";
import { Contact } from "./models/Contact";
import { FollowUp } from "./models/FollowUp";

async function seed() {
  await mongoose.connect(config.mongoUri);
  const email = "demo@contextcontacts.local";
  let user = await User.findOne({ email });
  if (!user) user = await User.create({ name: "Demo User", email, passwordHash: "password123" });
  await Contact.deleteMany({ userId: user._id });
  await Contact.insertMany([
    { userId: user._id, name: "Alex Morgan", email: "alex@example.com", company: "Northstar", notes: "Met at the product meetup." },
    { userId: user._id, name: "Jordan Lee", phone: "+1 555 0100", company: "Fieldwork", notes: "Follow up next week." }
  ]);
  const contacts = await Contact.find({ userId: user._id });
  await FollowUp.deleteMany({ userId: user._id });
  await FollowUp.insertMany([
    { userId: user._id, contactId: contacts[0]._id, title: "Share the product meetup notes", dueAt: new Date(Date.now() + 86400000) },
    { userId: user._id, contactId: contacts[1]._id, title: "Send the introduction", dueAt: new Date(Date.now() + 3 * 86400000) }
  ]);
  console.log(`Seeded demo account ${email} (password: password123)`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exitCode = 1;
});
