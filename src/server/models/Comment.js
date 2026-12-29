import mongoose from 'mongoose';

const CommentSchema = new mongoose.Schema({
  blogId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Blog',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  text: {
    type: String,
    required: true,
    trim: true
  },
  parentComment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Comment',
    default: null
  },
  sentiment: {
    type: String,
    enum: ['positive', 'negative', 'neutral', 'unknown'],
    default: 'unknown'
  },
  sentimentConfidence: {
    type: Number,
    default: 0
  },
  moderationStatus: {
    type: String,
    enum: ['approved', 'review', 'hidden'],
    default: 'approved'
  },
  toxicityScores: {
    toxicity: { type: Number, default: 0 },
    severe_toxicity: { type: Number, default: 0 },
    insult: { type: Number, default: 0 },
    threat: { type: Number, default: 0 },
    identity_attack: { type: Number, default: 0 },
    obscene: { type: Number, default: 0 },
    sexual_explicit: { type: Number, default: 0 }
  }
}, {
  timestamps: true
});

CommentSchema.index({ blogId: 1, createdAt: -1 });
CommentSchema.index({ parentComment: 1 });
CommentSchema.index({ moderationStatus: 1, 'toxicityScores.toxicity': -1 });

const Comment = mongoose.model('Comment', CommentSchema);
export default Comment;
