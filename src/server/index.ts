import express from 'express';
import http from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dns from 'dns';

// Import Routes
import authRoutes from './routes/auth';
import blogRoutes from './routes/blog';
import commentRoutes from './routes/comment';
import notificationRoutes from './routes/notification';
import userRoutes from './routes/user';
import restrictedWordsRoutes from './routes/restrictedWords';
import communityRoutes from './routes/community';
import collectionRoutes from './routes/collection';
import searchRoutes from './routes/search.routes';
import adminRoutes from './routes/admin.routes';
import Blog from './models/Blog';

dotenv.config();

// Fix local ISP DNS resolution issues for MongoDB SRV records
dns.setServers(['8.8.8.8', '1.1.1.1']);

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*', // For local dev, allow all origins
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Save io globally so other files can trigger live notifications
(global as any).io = io;

// Middleware
app.use(cors());
app.use((req: any, res: any, next: any) => {
  const cookieHeader = req.headers.cookie;
  req.cookies = {};
  if (cookieHeader) {
    cookieHeader.split(';').forEach((cookie: string) => {
      const parts = cookie.split('=');
      req.cookies[parts.shift()!.trim()] = decodeURIComponent(parts.join('='));
    });
  }
  next();
});
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Routes Hook
app.use('/api/auth', authRoutes);
app.use('/api/blogs', blogRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/restricted-words', restrictedWordsRoutes);
app.use('/api/communities', communityRoutes);
app.use('/api/collections', collectionRoutes);
app.use('/api/search', searchRoutes);
app.use('/api/admin', adminRoutes);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distPath = path.join(__dirname, '../../dist');
const hasBuiltDist = fs.existsSync(path.join(distPath, 'index.html'));

// Serve static assets in production mode or if built frontend bundle exists
if (process.env.NODE_ENV === 'production' || hasBuiltDist) {
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(path.join(distPath, 'index.html'));
    }
  });
} else {
  // Basic server check during development without built dist
  app.get('/', (req, res) => {
    res.json({ message: 'BlogSphere API running smoothly in development' });
  });
}

// Database Connection
const MONGODB_URI = process.env.MONGODB_URI;
mongoose
  .connect(MONGODB_URI)
  .then(async () => {
    console.log('Successfully connected to MongoDB.');
    try {
      await Blog.updateMany({ summary: '.' }, { $set: { summary: '' } });
      console.log('Successfully cleaned up any legacy dot summaries in the database.');
    } catch (dbErr: any) {
      console.error('Database cleanup warning:', dbErr.message);
    }
  })
  .catch((err: any) => {
    console.error('MongoDB connection error:', err.message);
    console.log('Please ensure local MongoDB is running, or set MONGODB_URI in .env');
  });

// Socket.io Real-time Operations
// Track active collaborators in-memory: blogId -> { socketId: { userId, userName, userAvatar, activeBlockId } }
interface Collaborator {
  userId: string;
  userName: string;
  userAvatar?: string;
  activeBlockId?: string;
}
const activeCollaborators: { [blogId: string]: { [socketId: string]: Collaborator } } = {};

io.on('connection', (socket: Socket) => {
  // Join private room for real-time notifications
  socket.on('join_user', (userId: string) => {
    socket.join(`user_${userId}`);
  });

  // Join collection room for real-time updates
  socket.on('join_collection', (collectionId: string) => {
    socket.join(`collection_${collectionId}`);
  });

  socket.on('leave_collection', (collectionId: string) => {
    socket.leave(`collection_${collectionId}`);
  });

  // Collaborative Editor: Join Room
  socket.on('join_collab', ({ blogId, userId, userName, userAvatar }: { blogId: string; userId: string; userName: string; userAvatar?: string }) => {
    socket.join(`blog_collab_${blogId}`);

    if (!activeCollaborators[blogId]) {
      activeCollaborators[blogId] = {};
    }

    // Add collaborator with metadata
    activeCollaborators[blogId][socket.id] = { 
      userId, 
      userName, 
      userAvatar: userAvatar || '',
      activeBlockId: undefined 
    };

    // Broadcast active contributors to the room
    io.to(`blog_collab_${blogId}`).emit('collab_users', Object.values(activeCollaborators[blogId]));
  });

  // Collaborative Editor: Track Cursor / Focus on specific Block
  socket.on('collab_focus', ({ blogId, userId, userName, blockId }: { blogId: string; userId: string; userName: string; blockId: string | null }) => {
    if (activeCollaborators[blogId] && activeCollaborators[blogId][socket.id]) {
      activeCollaborators[blogId][socket.id].activeBlockId = blockId || undefined;
      io.to(`blog_collab_${blogId}`).emit('collab_users', Object.values(activeCollaborators[blogId]));
    }
    socket.to(`blog_collab_${blogId}`).emit('block_focused', { userId, userName, blockId });
  });

  // Collaborative Editor: Real-time Cursor Movement (Figma / Notion style live pointer)
  socket.on('collab_cursor', ({ blogId, userId, userName, x, y, blockId }: { blogId: string; userId: string; userName: string; x: number; y: number; blockId?: string }) => {
    socket.to(`blog_collab_${blogId}`).emit('cursor_moved', { userId, userName, x, y, blockId });
  });

  // Collaborative Editor: Cursor Leaves Canvas
  socket.on('collab_cursor_leave', ({ blogId, userId }: { blogId: string; userId: string }) => {
    socket.to(`blog_collab_${blogId}`).emit('cursor_removed', { userId });
  });

  // Collaborative Editor: Granular Block Edit (Async non-blocking editing per block)
  socket.on('edit_block', ({ blogId, blockId, field, val, userId }: { blogId: string; blockId: string; field: string; val: any; userId: string }) => {
    socket.to(`blog_collab_${blogId}`).emit('block_updated', { blockId, field, val, userId });
  });

  // Collaborative Editor: Structural block updates (reorder, add, delete)
  socket.on('edit_blocks_structure', ({ blogId, blocks, userId }: { blogId: string; blocks: any[]; userId: string }) => {
    socket.to(`blog_collab_${blogId}`).emit('blocks_structure_updated', { blocks, userId });
  });

  // Collaborative Editor: Metadata updates (title, cover, category, tags)
  socket.on('edit_meta', ({ blogId, field, val, userId }: { blogId: string; field: string; val: any; userId: string }) => {
    socket.to(`blog_collab_${blogId}`).emit('meta_updated', { field, val, userId });
  });

  // Collaborative Editor: Typing indicator
  socket.on('collab_typing', ({ blogId, userId, userName, isTyping }: { blogId: string; userId: string; userName: string; isTyping: boolean }) => {
    socket.to(`blog_collab_${blogId}`).emit('collab_user_typing', { userId, userName, isTyping });
  });

  // Collaborative Editor: Sync full content changes (fallback / whole sync)
  socket.on('edit_content', ({ blogId, content, title, userId }: { blogId: string; content: string; title: string; userId?: string }) => {
    socket.to(`blog_collab_${blogId}`).emit('content_updated', { content, title, userId });
  });

  // Collaborative Sprints: Start Sprint
  socket.on('start_sprint', ({ blogId, durationMs, wordCountGoal }: { blogId: string; durationMs: number; wordCountGoal: number }) => {
    io.to(`blog_collab_${blogId}`).emit('sprint_started', {
      durationMs,
      wordCountGoal,
      startTime: Date.now()
    });
  });

  // Collaborative Sprints: Update Word Count
  socket.on('update_sprint_progress', ({ blogId, userId, wordCount }: { blogId: string; userId: string; wordCount: number }) => {
    socket.to(`blog_collab_${blogId}`).emit('sprint_progress', {
      userId,
      wordCount
    });
  });

  // Collaborative Sprints: Cancel Sprint
  socket.on('cancel_sprint', ({ blogId }: { blogId: string }) => {
    io.to(`blog_collab_${blogId}`).emit('sprint_cancelled');
  });

  // Collaborative Editor: Kick / Remove Collaborator
  socket.on('kick_collaborator', ({ blogId, userId }: { blogId: string; userId: string }) => {
    if (activeCollaborators[blogId]) {
      Object.entries(activeCollaborators[blogId]).forEach(([sId, collab]) => {
        if (collab.userId === userId) {
          const targetSocket = io.sockets.sockets.get(sId);
          if (targetSocket) {
            targetSocket.leave(`blog_collab_${blogId}`);
            targetSocket.emit('collab_kicked', { blogId, message: 'You have been removed from this co-authoring session by the author.' });
          }
          delete activeCollaborators[blogId][sId];
        }
      });
      io.to(`blog_collab_${blogId}`).emit('collab_users', Object.values(activeCollaborators[blogId]));
      io.to(`blog_collab_${blogId}`).emit('collaborator_removed', { userId });
      io.to(`blog_collab_${blogId}`).emit('cursor_removed', { userId });
    }
  });

  // Collaborative Editor: Leave Room
  socket.on('leave_collab', ({ blogId, userId }: { blogId: string; userId?: string }) => {
    socket.leave(`blog_collab_${blogId}`);
    if (userId) {
      socket.to(`blog_collab_${blogId}`).emit('cursor_removed', { userId });
    }
    if (activeCollaborators[blogId] && activeCollaborators[blogId][socket.id]) {
      const leavingUserId = activeCollaborators[blogId][socket.id].userId;
      socket.to(`blog_collab_${blogId}`).emit('cursor_removed', { userId: leavingUserId });
      delete activeCollaborators[blogId][socket.id];
      if (Object.keys(activeCollaborators[blogId]).length === 0) {
        delete activeCollaborators[blogId];
      } else {
        io.to(`blog_collab_${blogId}`).emit('collab_users', Object.values(activeCollaborators[blogId]));
      }
    }
  });

  // Handle Disconnect
  socket.on('disconnect', () => {
    // Search and remove this socket from all collaboration sessions
    Object.keys(activeCollaborators).forEach((blogId) => {
      if (activeCollaborators[blogId][socket.id]) {
        const leavingUserId = activeCollaborators[blogId][socket.id].userId;
        socket.to(`blog_collab_${blogId}`).emit('cursor_removed', { userId: leavingUserId });
        delete activeCollaborators[blogId][socket.id];
        if (Object.keys(activeCollaborators[blogId]).length === 0) {
          delete activeCollaborators[blogId];
        } else {
          io.to(`blog_collab_${blogId}`).emit('collab_users', Object.values(activeCollaborators[blogId]));
        }
      }
    });
  });
});

const PORT = Number(process.env.PORT) || 5000;

// Graceful port-conflict handler — prevents unhandled crash on EADDRINUSE
server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n[BlogSphere] ❌ Port ${PORT} is already in use.`);
    console.error(`[BlogSphere] 💡 Run this in your terminal to free it:\n`);
    console.error(`   netstat -ano | findstr :${PORT}   → get PID`);
    console.error(`   taskkill /PID <PID> /F\n`);
    process.exit(1);
  } else {
    throw err;
  }
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`BlogSphere backend running on port ${PORT}`);

  // Ensure only the main admin from .env exists as admin
  (async () => {
    try {
      const User = (await import('./models/User.js')).default;
      const bcrypt = (await import('bcryptjs')).default;
      const adminEmail = process.env.ADMIN_EMAIL || 'pateldeep042007@gmail.com';
      const adminPassword = process.env.ADMIN_PASSWORD || 'Deep9876@@##';
      const adminName = process.env.ADMIN_NAME || 'Deep Patel';
      const adminUsername = process.env.ADMIN_USERNAME || 'pateldeep04';

      // Demote any other admin accounts so only the main admin holds the admin role
      await User.updateMany(
        { role: 'admin', email: { $ne: adminEmail } },
        { $set: { role: 'author' } }
      );

      const admin = await User.findOne({ email: adminEmail });
      if (!admin) {
        const hashedPassword = await bcrypt.hash(adminPassword, 10);
        const newAdmin = new User({
          name: adminName,
          username: adminUsername,
          email: adminEmail,
          password: hashedPassword,
          role: 'admin',
          bio: 'System Administrator of BlogSphere Platform.',
          profileImage: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&q=80&w=150'
        });
        await newAdmin.save();
        console.log(`[System Init] Created main admin account: ${adminEmail}`);
      } else {
        let updated = false;
        if (admin.role !== 'admin') {
          admin.role = 'admin';
          updated = true;
        }
        const isPasswordMatch = await bcrypt.compare(adminPassword, admin.password);
        if (!isPasswordMatch) {
          admin.password = await bcrypt.hash(adminPassword, 10);
          updated = true;
        }
        if (updated) {
          await admin.save();
          console.log(`[System Init] Synchronized main admin account: ${adminEmail}`);
        }
      }
    } catch (err: any) {
      console.error('Default admin check error:', err.message);
    }
  })();

  // Start automated scheduled blog publisher (every 30 seconds)
  const THIRTY_SECONDS = 30 * 1000;
  setInterval(async () => {
    try {
      const { checkAndPublishScheduledBlogs } = await import('./controllers/blogController.js');
      await checkAndPublishScheduledBlogs();
    } catch (err: any) {
      console.error('Scheduled blog publisher error:', err.message);
    }
  }, THIRTY_SECONDS);
});

