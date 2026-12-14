const mongoose = require('mongoose');

// One AI assistant conversation, owned by one admin.
// `messages` are stored in DeepSeek (OpenAI chat) format, including
// `reasoning_content`, which must be sent back on every later request.
// `actions` holds what the UI shows for each tool call, keyed by call id.
const agentChatSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, default: 'New chat' },
    messages: { type: [mongoose.Schema.Types.Mixed], default: [] },
    actions: [
      {
        _id: false,
        callId: { type: String, required: true },
        name: String,
        kind: { type: String, enum: ['read', 'change'] },
        label: String, // "Update product"
        target: String, // "TetraMin Tropical Flakes 100g"
        changes: [{ _id: false, field: String, from: mongoose.Schema.Types.Mixed, to: mongoose.Schema.Types.Mixed }],
        args: mongoose.Schema.Types.Mixed, // exact call that runs on approve
        status: { type: String, enum: ['pending', 'running', 'done', 'error', 'rejected'] },
        result: String, // short text shown to the admin
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model('AgentChat', agentChatSchema);
