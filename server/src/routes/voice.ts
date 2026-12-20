import { Router } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { requireAuth } from "../middleware/auth";
import { Contact } from "../models/Contact";
import { Interaction } from "../models/Interaction";
import { FollowUp } from "../models/FollowUp";
import { transcriptionService } from "../services/transcription";
import { extractContext } from "../services/extraction";
const router=Router();router.use(requireAuth);
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024,files:1}});
const uploadMiddleware=upload.single("audio");
router.post("/:id/voice-note",rateLimit({windowMs:900000,limit:20}),uploadMiddleware,async(req,res,next)=>{try{if(!mongoose.isValidObjectId(req.params.id))return res.status(404).json({error:{code:"NOT_FOUND",message:"Contact not found"}});const contact=await Contact.findOne({_id:req.params.id,userId:req.userId});if(!contact)return res.status(404).json({error:{code:"NOT_FOUND",message:"Contact not found"}});const file=(req as any).file;if(!file)return res.status(400).json({error:{code:"AUDIO_REQUIRED",message:"An audio file is required"}});const result=await transcriptionService.transcribe(file.buffer,file.mimetype);const browserTranscript=typeof(req as any).body?.transcript==="string"?(req as any).body.transcript.trim():"";const provider=result.transcript.trim()?result.provider:"fallback";const transcript=result.transcript.trim()||browserTranscript;const extracted=await extractContext(transcript);return res.json({transcript,provider,extracted,followUpDate:extracted.followUpDate})}catch(error){return next(error)}});
router.post("/:id/interactions", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Contact not found" } });
    }
    const contact = await Contact.findOne({ _id: req.params.id, userId: req.userId });
    if (!contact) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Contact not found" } });
    }
    const data = z.object({
      transcript: z.string().trim().min(1).max(10000),
      metAt: z.string().trim().max(500).default(""),
      promises: z.array(z.string().trim().min(1).max(500)).max(30).default([]),
      tags: z.array(z.string().trim().min(1).max(30)).max(30).default([]),
      summary: z.string().trim().max(2000).optional(),
      followUpDate: z.coerce.date().optional()
    }).parse(req.body);
    const extracted = await extractContext(data.transcript);
    const metAt = data.metAt || extracted.metAt;
    const promises = data.promises.length ? data.promises : extracted.promises;
    const tags = data.tags.length ? data.tags : [...new Set(extracted.tags)];
    const followUpDate = data.followUpDate
      ?? (extracted.followUpDate ? new Date(extracted.followUpDate) : undefined);
    const interaction = await Interaction.create({
      contactId: contact.id,
      userId: req.userId,
      transcript: data.transcript,
      summary: data.summary ?? extracted.summary,
      followUpDate,
      extracted: { metAt, promises, tags }
    });
    await Contact.findByIdAndUpdate(contact.id, {
      metAt,
      tags: [...new Set([...(contact as any).tags ?? [], ...tags])],
      notes: data.transcript
    });
    const eventTitle = data.transcript.split(/[.!?](?:\s|$)/, 1)[0].trim().slice(0, 120) || "Upcoming event";
    const followUpTitles = promises.length ? promises : [eventTitle];
    const followUps = followUpDate
      ? await Promise.all(followUpTitles.map((title) => FollowUp.create({
        contactId: contact.id,
        userId: req.userId,
        title,
        dueAt: followUpDate
      })))
      : [];
    return res.status(201).json({ interaction, followUps });
  } catch (error) {
    return next(error);
  }
});

router.get("/history/interactions", async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(100, Math.max(1, Number(req.query.limit ?? 50)));
    const filter = { userId: req.userId };
    const [items, total] = await Promise.all([
      Interaction.find(filter)
        .populate("contactId", "name")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Interaction.countDocuments(filter)
    ]);
    return res.json({ items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    return next(error);
  }
});

router.get("/:id/interactions", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Contact not found" } });
    }
    const contact = await Contact.findOne({ _id: req.params.id, userId: req.userId });
    if (!contact) {
      return res.status(404).json({ error: { code: "NOT_FOUND", message: "Contact not found" } });
    }
    const items = await Interaction.find({ contactId: contact.id, userId: req.userId })
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ items });
  } catch (error) {
    return next(error);
  }
});
export default router;
