import mongoose from 'mongoose';

const ReadHistorySchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  blog: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Blog',
    required: true
  },
  firstReadAt: {
    type: Date,
    default: Date.now
  },
  lastReadAt: {
    type: Date,
    default: Date.now
  },
  readCount: {
    type: Number,
    default: 1,
    min: 1
  },
  totalDurationSeconds: {
    type: Number,
    default: 0,
    min: 0
  },
  completed: {
    type: Boolean,
    default: false
  }
});

// One history entry per (user, blog) pair, sorted efficiently by most recent read
ReadHistorySchema.index({ user: 1, blog: 1 }, { unique: true });
ReadHistorySchema.index({ user: 1, lastReadAt: -1 });

const ReadHistory = mongoose.model('ReadHistory', ReadHistorySchema);
export default ReadHistory;
