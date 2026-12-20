import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { Contact } from "../models/Contact";
import { requireAuth } from "../middleware/auth";

const router = Router();
const contactFields = {
  name: z.string().trim().min(1).max(120),
  email: z.union([z.string().trim().email().max(254), z.literal("")]).optional(),
  phone: z.string().trim().max(40).optional(),
  company: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(5000).optional()
};
const createSchema = z.object(contactFields);
const updateSchema = z.object({
  name: contactFields.name.optional(),
  email: contactFields.email,
  phone: contactFields.phone,
  company: contactFields.company,
  notes: contactFields.notes
}).refine((value) => Object.keys(value).length > 0, "Provide at least one field to update");

router.use(requireAuth);

router.get("/", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 30)));
    const filter: Record<string, unknown> = { userId: req.userId };
    if (req.query.status === "active" || req.query.status === "archived") filter.status = req.query.status;
    if (typeof req.query.tag === "string") filter.tags = req.query.tag;
    if (typeof req.query.search === "string" && req.query.search.trim()) {
      filter.$text = { $search: req.query.search.trim() };
    }
    const [items, total] = await Promise.all([
      Contact.find(filter).sort({ updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
      Contact.countDocuments(filter)
    ]);
    res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const data = createSchema.parse(req.body);
    const contact = await Contact.create({ ...data, userId: req.userId });
    res.status(201).json(contact);
  } catch (error) {
    next(error);
  }
});

router.param("id", (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ message: "Contact not found" });
    return;
  }
  next();
});

router.get("/:id", async (req, res, next) => {
  try {
    const contact = await Contact.findOne({ _id: req.params.id, userId: req.userId });
    if (!contact) return res.status(404).json({ message: "Contact not found" });
    return res.json(contact);
  } catch (error) {
    return next(error);
  }
});

router.patch("/:id", async (req, res, next) => {
  try {
    const data = updateSchema.parse(req.body);
    const contact = await Contact.findOneAndUpdate(
      { _id: req.params.id, userId: req.userId },
      data,
      { new: true, runValidators: true }
    );
    if (!contact) return res.status(404).json({ message: "Contact not found" });
    return res.json(contact);
  } catch (error) {
    return next(error);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const contact = await Contact.findOneAndDelete({ _id: req.params.id, userId: req.userId });
    if (!contact) return res.status(404).json({ message: "Contact not found" });
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
});

export default router;
