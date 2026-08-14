import mongoose from "mongoose";

/**
 * A demo request from the landing page.
 *
 * Intentionally narrow: name, how to reach them, and enough context for
 * whoever follows up to open the conversation properly. Nothing here is
 * patient data — this collection must never become a place where clinical
 * information lands.
 */
const leadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    // Stored lowercase so the (email, createdAt) duplicate check is
    // case-insensitive without needing a collation-aware index.
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160, index: true },
    phone: { type: String, trim: true, maxlength: 24, default: "" },
    clinic: { type: String, trim: true, maxlength: 120, default: "" },
    role: {
      type: String,
      enum: ["doctor", "clinic-admin", "hospital", "patient", "other"],
      default: "other",
    },
    message: { type: String, trim: true, maxlength: 1000, default: "" },

    // Provenance — where on the page the form was submitted from, plus UTM
    // tags if the visitor arrived from a campaign.
    source: { type: String, trim: true, maxlength: 60, default: "landing" },
    utm: {
      source: { type: String, trim: true, maxlength: 80, default: "" },
      medium: { type: String, trim: true, maxlength: 80, default: "" },
      campaign: { type: String, trim: true, maxlength: 120, default: "" },
    },

    status: {
      type: String,
      enum: ["new", "contacted", "qualified", "closed"],
      default: "new",
      index: true,
    },
  },
  { timestamps: true },
);

// Newest-first listing is the only read pattern this collection has.
leadSchema.index({ createdAt: -1 });

export const Lead = mongoose.models.Lead ?? mongoose.model("Lead", leadSchema);
