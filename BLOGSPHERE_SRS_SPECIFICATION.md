# 📄 BlogSphere — Software Requirements Specification (SRS) & Feature Specification Guide

> **Document Version**: 1.0.0  
> **Target Audience**: Developers, Software Architects, Product Managers, Technical Writers  
> **System Name**: BlogSphere — Smart Community Blog Platform  
> **Repository**: `BlogSphere/BlogSphere`  

---

## 📋 Table of Contents
1. [Executive Summary & System Overview](#1-executive-summary--system-overview)
2. [Technology Stack & System Architecture](#2-technology-stack--system-architecture)
3. [Feasibility Study](#3-feasibility-study)
   - [3.1 Technical Feasibility](#31-technical-feasibility)
   - [3.2 Economic & Monetization Feasibility](#32-economic--monetization-feasibility)
   - [3.3 Operational Feasibility](#33-operational-feasibility)
   - [3.4 Schedule & Implementation Feasibility](#34-schedule--implementation-feasibility)
   - [3.5 Social, Legal & Moderation Feasibility](#35-social-legal--moderation-feasibility)
4. [User Roles & Authorization Matrix](#4-user-roles--authorization-matrix)
5. [Functional Requirements by Feature Module](#5-functional-requirements-by-feature-module)
   - [5.1 Authentication & User Profile Management](#51-authentication--user-profile-management)
   - [5.2 Modular Rich Post Editor & Writing Assistant](#52-modular-rich-post-editor--writing-assistant)
   - [5.3 Real-Time Collaboration & WebSockets](#53-real-time-collaboration--websockets)
   - [5.4 Smart AI Recommendation Engine](#54-smart-ai-recommendation-engine)
   - [5.5 Creator Leaderboard & Revenue Analytics Engine](#55-creator-leaderboard--revenue-analytics-engine)
   - [5.6 Collections & Series Builder](#56-collections--series-builder)
   - [5.7 Communities & Sub-group Hubs](#57-communities--sub-group-hubs)
   - [5.8 Interactive Engagement & AI Content Tools](#58-interactive-engagement--ai-content-tools)
   - [5.9 Automated Moderation & Restricted Words Control](#59-automated-moderation--restricted-words-control)
   - [5.10 Monetization & AdCenter Dashboard](#510-monetization--adcenter-dashboard)
   - [5.11 Daily AI Briefs & Newsletter System](#511-daily-ai-briefs--newsletter-system)
6. [Database Schemas & Data Model Specifications](#6-database-schemas--data-model-specifications)
7. [Complete API Endpoint Matrix](#7-complete-api-endpoint-matrix)
8. [Non-Functional Requirements (NFRs)](#8-non-functional-requirements-nfrs)

---

## 1. Executive Summary & System Overview

**BlogSphere** is an advanced, real-time collaborative blogging and community platform built on the MERN stack (MongoDB, Express.js, React 19, Node.js) and powered by Google Gemini AI services.

### Core Value Proposition
- **AI-Enhanced Content Creation**: Interactive AI DocTutor drawer, block-by-block text expansion/polishing, automated grammar checking, quiz generation, podcast transcript generation, and debate generation.
- **Smart Personalized Content Delivery**: Multi-factor AI recommendation engine combined with bio-classification upon registration.
- **Real-Time Co-Authoring**: Concurrent multi-user editing with WebSockets (Socket.io).
- **Gamified Creator Ecosystem**: Public real-time creator leaderboard with automated earnings estimations based on user engagement metrics.
- **Robust Admin & Moderation Controls**: Dual-layer moderation combining automated Gemini AI content checks and real-time blacklisted word filtering.

---

## 2. Technology Stack & System Architecture

### 2.1 Technical Stack Overview

| Layer | Component / Library | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19 (Vite) | Single Page Application framework with Fast Refresh |
| **State Management** | Redux Toolkit & React Context | Global state for auth (`authSlice`) and Toast Notification context |
| **Styling & UI** | Tailwind CSS, Lucide React, Framer Motion | Glassmorphic aesthetics, dark/light theme, micro-animations |
| **Real-Time Engine** | Socket.io Client / Server | Bidirectional event synchronization for live editing & updates |
| **Backend Framework**| Node.js & Express.js | RESTful HTTP API & WebSocket socket handler |
| **Database & ODM** | MongoDB & Mongoose ODM | Document store with indexed schemas & virtual references |
| **AI Integration** | Google Gemini API (`@google/genai`) | DocTutor, Bio classification, moderation, quizzes, podcast generation |
| **Authentication** | JSON Web Token (JWT) & bcryptjs | Stateless authorization with encrypted passwords |

---

## 3. Feasibility Study

The feasibility study is a critical phase in system development that determines whether the proposed system is viable, practical, and sustainable. It evaluates multiple dimensions such as technical requirements, economic cost, operational usability, schedule constraints, and social acceptance to ensure successful implementation of the project.

For the **BlogSphere** Web Application, the feasibility study is conducted using the TELOS framework to analyze whether the system can be developed effectively using available resources and meet the requirements of readers, authors, and administrators.

### 3.1 Technical Feasibility
- **Full-Stack JavaScript Ecosystem**: The choice of MongoDB, Express.js, React 19 (Vite), and Node.js (MERN) provides a unified runtime, single-language code reuse, high development velocity, and an extensive open-source library ecosystem.
- **Serverless AI Integration**: Leveraging Google Gemini (`@google/genai`) via stateless REST APIs eliminates local GPU/LLM infrastructure overhead while providing cutting-edge generative AI capabilities (DocTutor coach, quiz/podcast/debate generators, bio-taxonomies, and toxicity checks).
- **Real-Time Bidirectional Event Streaming**: Socket.io facilitates low-latency live co-authoring, active collaborator presence indicators, and collaborative collection updates with sub-50ms sync intervals.
- **Scalable Data Architecture**: MongoDB document-based collections with indexed lookup fields (`slug`, `curator`, `status`, `createdAt`) provide fast retrieval ($P_{95} < 200\text{ms}$) under concurrent user workloads.

### 3.2 Economic & Monetization Feasibility
- **Minimal Initial Capital Outlay**: Development is powered entirely by open-source technologies, free-tier/pay-as-you-grow MongoDB Atlas clusters, and cost-effective Google Gemini API usage.
- **Multi-Stream Monetization Model**:
  - **AdCenter & AdSense Integration**: Configurable ad placement slots (Header Banner, Native In-Feed, Sidebar, Sticky Footer) with impression, click, and eCPM tracking.
  - **Creator Engagement Revenue Model**: A transparent engagement-based revenue split ($0.005/view, $0.25/post, $0.10/like, $0.05/reaction, $0.02/comment) that motivates high-quality content production.
  - **Premium Gated Access**: AI-generated Daily Briefs and executive digests feature authentication/membership gates for monetization.
- **Financial Sustainability**: Platform payout liabilities directly correlate with platform engagement, ensuring operational expenditures scale proportionately with audience growth.

### 3.3 Operational Feasibility
- **High Usability & Low Learning Curve**: A modern, glassmorphic UI styled with Tailwind CSS and subtle Framer Motion micro-interactions makes navigation seamless for readers and content creators alike.
- **Author Empowerment**: Features such as modular block editing, instant Gemini rewrite tools, snapshot version rollbacks, and interactive DocTutor guidance significantly reduce authoring friction.
- **Comprehensive Administration**: System administrators gain comprehensive visibility via the Admin Panel (`/admin`), equipped with flagged moderation queues, dynamic restricted-word regex filters, user role management, and exportable financial reports (CSV/Excel).

### 3.4 Schedule & Implementation Feasibility
- **Agile Modular Roadmap**: Development was partitioned into well-defined, incremental milestones:
  - **Phase 1**: Core authentication, JWT security, profile models, and database schema setup.
  - **Phase 2**: Modular block editor, draft state management, and real-time Socket.io co-editing rooms.
  - **Phase 3**: Google Gemini AI feature integration (DocTutor, Quiz, Podcast, Debate, Recommendations).
  - **Phase 4**: Communities, Collection series builder, and multi-reaction engagement tools.
  - **Phase 5**: Admin moderation center, AdCenter dashboard, and Creator revenue analytics.
- **Timely Delivery**: Decoupled client-server architecture allowed concurrent frontend and backend development within the academic and production schedule.

### 3.5 Social, Legal & Moderation Feasibility
- **Content Safety & Anti-Abuse**: A dual-tier moderation pipeline (instant restricted-word regex screening + Gemini AI toxicity analysis) actively protects community standards.
- **Privacy & User Sovereignty**: Complies with modern privacy best practices with bcrypt salt-hashing, JWT stateless sessions, toggleable public/private profile visibility, and anonymous publishing options.
- **Linguistic Inclusivity**: Built-in translation services (English, Hindi, Gujarati) make articles accessible to a diverse multilingual audience, fostering inclusivity.

---

## 4. User Roles & Authorization Matrix

The platform defines three primary explicit user roles plus guest access:

| Capability / Resource | Guest User | Reader (`reader`) | Author (`author`) | System Admin (`admin`) |
| :--- | :---: | :---: | :---: | :---: |
| Browse Public Articles & Directories | ✅ | ✅ | ✅ | ✅ |
| View Creator Leaderboard | ✅ | ✅ | ✅ | ✅ |
| Toggle Light / Dark Theme | ✅ | ✅ | ✅ | ✅ |
| Save / Bookmark Articles | ❌ | ✅ | ✅ | ✅ |
| React & Post Nested Comments | ❌ | ✅ | ✅ | ✅ |
| Subscribe to Author / Category | ❌ | ✅ | ✅ | ✅ |
| Submit AI Quiz Responses | ❌ | ✅ | ✅ | ✅ |
| Create, Edit & Publish Blogs | ❌ | ❌ | ✅ | ✅ |
| Use AI DocTutor & Block Assistant | ❌ | ❌ | ✅ | ✅ |
| Real-Time Collaborative Co-Editing | ❌ | ❌ | ✅ | ✅ |
| Create & Manage Collections | ❌ | ❌ | ✅ | ✅ |
| Review Flagged Content & Reports | ❌ | ❌ | ❌ | ✅ |
| Manage Restricted Words Blacklist | ❌ | ❌ | ❌ | ✅ |
| Manage System Users & Roles | ❌ | ❌ | ❌ | ✅ |
| Trigger Daily Analytics & AI Briefs | ❌ | ❌ | ❌ | ✅ |

---

## 5. Functional Requirements by Feature Module

### 5.1 Authentication & User Profile Management
- **FR-AUTH-01 (User Registration)**: System must allow users to register with `name`, `email`, and `password`. Dynamic signup requests for the `admin` role are explicitly blocked.
- **FR-AUTH-02 (System Admin Bootstrapping)**: On application startup, if no admin exists, the system automatically bootstraps a default system administrator (`admin@blogsphere.com`).
- **FR-AUTH-03 (AI Bio Classification)**: Upon profile creation or bio update, Google Gemini analyzes the user bio to extract high-level categories (e.g. Technology, Travel, Education) and system-level hidden tags to seed content recommendations immediately.
- **FR-AUTH-04 (Account Privacy Controls)**: Users can toggle between `Public` and `Private` profile visibility. Private profiles mask granular statistics and personal links from public directory queries.
- **FR-AUTH-05 (Avatar Management)**: Local image upload support converts files directly into base64 strings with live client-side preview.
- **FR-AUTH-06 (Reputation & Badges)**: Authors accumulate reputation points based on published articles, total view velocity, likes, and reactions, automatically updating badges (`Reader`, `Creator`, `Elite Author`).

### 5.2 Modular Rich Post Editor & Writing Assistant
- **FR-EDIT-01 (Block-Based Editor)**: Authors construct posts using modular content blocks (Headings, Paragraphs, Lists, Quotes, Code snippets, Media).
- **FR-EDIT-02 (Gemini AI Block Assistant)**: Authors can select individual text blocks and invoke Gemini AI to polish, expand, rephrase, or change writing tone dynamically.
- **FR-EDIT-03 (AI DocTutor Drawer)**: An interactive writing coach panel evaluates full draft quality (scoring 0–100), detects readability issues, and gives actionable recommendations.
- **FR-EDIT-04 (Drafts & Scheduled Publishing)**: Supports status transitions (`draft`, `published`, `scheduled`). Scheduled posts specify a `scheduledPublishTime`.
- **FR-EDIT-05 (Version History & Snapshot Restoration)**: Every major revision generates a immutable `BlogVersion` document, allowing authors to compare and restore past snapshots.
- **FR-EDIT-06 (Anonymous Publishing)**: Authors can toggle `isAnonymous: true` to conceal author details from public feeds and feed cards.
- **FR-EDIT-07 (Tag Normalization)**: User tags are automatically sanitized into single-word, lowercase alphanumeric strings.

### 5.3 Real-Time Collaboration & WebSockets
- **FR-SOC-01 (Live Co-Authoring)**: Sockets enable multiple authorized co-authors to edit the same article concurrently.
- **FR-SOC-02 (Presence & Cursor Sync)**: Broadcasts active active co-author presences and updates within socket room namespaces.
- **FR-SOC-03 (Collection Sockets)**: Real-time synchronization of item reordering and note modifications across co-curators of collections.

### 5.4 Smart AI Recommendation Engine
- **FR-REC-01 (Multi-Factor Scoring Algorithm)**: Computes dynamic relevance scores using:
  1. Category & interest overlap score
  2. Author follow status boost
  3. Reading history similarity vector
  4. Recency decay calculation
- **FR-REC-02 (Low-View Exposure Booster)**: Dynamically scales up score multipliers for newer or lower-view articles to prevent content starvation and improve feed diversity.

### 5.5 Creator Leaderboard & Revenue Analytics Engine
- **FR-LEAD-01 (Real-Time Leaderboard)**: Ranks creators publicly based on cumulative performance metrics.
- **FR-LEAD-02 (Estimated Earnings Calculation)**: Calculates author revenue estimates based on:
  $$\text{Earnings} = (\text{Views} \times 0.005) + (\text{Posts} \times 0.25) + (\text{Likes} \times 0.10) + (\text{Reactions} \times 0.05) + (\text{Comments} \times 0.02)$$
- **FR-LEAD-03 (Top Performing Article Highlight)**: Displays each top creator's highest-engaged article alongside their profile.

### 5.6 Collections & Series Builder
- **FR-COLL-01 (Curated Series)**: Authors aggregate related blog posts into ordered collections/series with custom slugs.
- **FR-COLL-02 (Item Reordering & Per-Item Notes)**: Curators can drag-and-drop post order and annotate individual items with up to 500 characters of contextual notes.
- **FR-COLL-03 (Visibility Settings)**: Supports `public`, `unlisted`, and `private` collections.

### 5.7 Communities & Sub-group Hubs
- **FR-COMM-01 (Topic-Based Hubs)**: Dedicated spaces for specialized subjects with custom rules, banner images, and subscriber counts.
- **FR-COMM-02 (AI Community Matcher)**: Recommends relevant communities for new blog posts based on semantic content evaluation.

### 5.8 Interactive Engagement & AI Content Tools
- **FR-ENG-01 (Nested Comment Threads)**: Multi-level threaded comment hierarchy with parent-child references.
- **FR-ENG-02 (Multi-Emoji Reactions)**: Supports `thumbsUp`, `heart`, `clap`, and `laugh` reaction counters.
- **FR-ENG-03 (AI Content Generators)**:
  - **AI Debate (`/api/blogs/:id/ai-debate`)**: Generates pro vs. con arguments based on the article's core thesis.
  - **AI Quiz (`/api/blogs/:id/quiz`)**: Synthesizes 5-question multiple choice quizzes to test reader comprehension with immediate scoring.
  - **AI Podcast Transcript (`/api/blogs/:id/podcast`)**: Converts long-form articles into conversational audio/podcast scripts.
- **FR-ENG-04 (Multi-Language Translation)**: Translates article content into English (`en`), Hindi (`hi`), and Gujarati (`gu`).

### 5.9 Automated Moderation & Restricted Words Control
- **FR-MOD-01 (Automated Gemini Moderation)**: Scans incoming posts for toxic content, hate speech, and spam probability.
- **FR-MOD-02 (Restricted Word Blacklist)**: System admins can manage a central database of blacklisted words. Input text is automatically screened against regex patterns.
- **FR-MOD-03 (User Reporting & Flagged Queue)**: Users can report posts with specific reasons. Posts exceeding report thresholds are placed in the admin flagged review queue.

### 5.10 Monetization & AdCenter Dashboard
- **FR-ADS-01 (Ad Center Interface)**: Centralized management interface (`/adsense`) for ad unit configurations and placement rules.
- **FR-ADS-02 (Revenue Metrics Tracking)**: Tracks ad impression velocity and estimated author revenue splits.

### 5.11 Daily AI Briefs & Newsletter System
- **FR-NEWS-01 (Automated Daily Briefs)**: Summarizes top trending daily platform topics into digestible executive summaries using Gemini AI.
- **FR-NEWS-02 (Premium Gating)**: Guests encountering daily briefs see a premium glassmorphic lock screen requiring authentication to access full reports.

---

## 6. Database Schemas & Data Model Specifications

### 6.1 `User` Schema
```typescript
interface IUser {
  _id: ObjectId;
  name: string;
  username?: string; // unique, lowercase
  email: string; // unique, lowercase
  googleId?: string;
  password?: string;
  bio: string;
  profileImage: string;
  role: 'reader' | 'author' | 'admin';
  isPrivate: boolean;
  reputationPoints: number;
  badge: string;
  followers: ObjectId[]; // ref: User
  following: ObjectId[]; // ref: User
  savedBlogs: ObjectId[]; // ref: Blog
  newsletterSubscribers: ObjectId[]; // ref: User
  subscribedCategories: string[];
  hiddenTags: string[]; // AI seeded secret tags
  collections: ObjectId[]; // ref: Collection
  followedCollections: ObjectId[]; // ref: Collection
  socialLinks: { twitter: string; github: string; website: string };
  isVerified: boolean;
  createdAt: Date;
}
```

### 6.2 `Blog` Schema
```typescript
interface IBlog {
  _id: ObjectId;
  title: string;
  slug: string; // unique
  content: string;
  coverImage: string;
  author: ObjectId; // ref: User
  category: string;
  tags: string[];
  likes: ObjectId[]; // ref: User
  reactions: {
    thumbsUp: ObjectId[];
    heart: ObjectId[];
    clap: ObjectId[];
    laugh: ObjectId[];
  };
  views: number;
  bounces: number;
  completions: number;
  totalReadTime: number;
  reports: Array<{ userId: ObjectId; reason: string; createdAt: Date }>;
  community?: ObjectId; // ref: Community
  isAnonymous: boolean;
  status: 'draft' | 'published' | 'scheduled';
  scheduledPublishTime?: Date;
  collaborators: ObjectId[]; // ref: User
  summary: string;
  keyPoints: string[];
  translations: Array<{ language: 'en' | 'hi' | 'gu'; title: string; content: string }>;
  createdAt: Date;
  updatedAt: Date;
}
```

### 6.3 `BlogVersion` Schema
```typescript
interface IBlogVersion {
  _id: ObjectId;
  blogId: ObjectId; // ref: Blog
  title: string;
  content: string;
  versionNumber: number;
  editedBy: ObjectId; // ref: User
  createdAt: Date;
}
```

### 6.4 `Comment` Schema
```typescript
interface IComment {
  _id: ObjectId;
  blogId: ObjectId; // ref: Blog
  userId: ObjectId; // ref: User
  text: string;
  parentComment?: ObjectId; // ref: Comment (for nesting)
  createdAt: Date;
}
```

### 6.5 `Collection` Schema
```typescript
interface ICollection {
  _id: ObjectId;
  title: string;
  slug: string; // unique
  description: string;
  coverImage: string;
  curator: ObjectId; // ref: User
  collaborators: ObjectId[]; // ref: User
  visibility: 'public' | 'unlisted' | 'private';
  items: Array<{ blog: ObjectId; order: number; note: string; addedAt: Date }>;
  itemsCount: number;
  followers: ObjectId[];
  followersCount: number;
  tags: string[];
  category: string;
  viewsCount: number;
  sharesCount: number;
  createdAt: Date;
  updatedAt: Date;
}
```

### 6.6 `RestrictedWord` Schema
```typescript
interface IRestrictedWord {
  _id: ObjectId;
  word: string; // unique, lowercase
  createdAt: Date;
}
```

---

## 7. Complete API Endpoint Matrix

### 🔐 Auth Routes (`/api/auth`)
| Method | Endpoint | Auth Required | Role | Description |
| :--- | :--- | :---: | :---: | :--- |
| `POST` | `/api/auth/register` | ❌ | Public | Register new user account |
| `POST` | `/api/auth/login` | ❌ | Public | Authenticate user & return JWT token |
| `GET` | `/api/auth/me` | ✅ | Any | Fetch currently authenticated user payload |

### 📰 Blog Routes (`/api/blogs`)
| Method | Endpoint | Auth Required | Role | Description |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/api/blogs` | ❌ | Public | Get paginated blogs with filter options |
| `POST` | `/api/blogs` | ✅ | Author/Admin | Create new blog draft/post |
| `GET` | `/api/blogs/trending` | Optional | Public | Fetch top trending articles |
| `GET` | `/api/blogs/recommendations`| ✅ | Any | Get personalized AI recommendations feed |
| `GET` | `/api/blogs/:slug` | ❌ | Public | Fetch single blog details by unique slug |
| `PUT` | `/api/blogs/:id` | ✅ | Author/Admin | Update existing blog post |
| `DELETE`| `/api/blogs/:id` | ✅ | Author/Admin | Delete blog post |
| `POST` | `/api/blogs/:id/like` | ✅ | Any | Toggle post like |
| `POST` | `/api/blogs/:id/react` | ✅ | Any | Add/toggle emoji reaction |
| `POST` | `/api/blogs/grammar-check` | ✅ | Author/Admin | Run Gemini AI grammar check on text block |
| `POST` | `/api/blogs/ai-rewrite` | ✅ | Author/Admin | Invoke AI block rewriter |
| `GET` | `/api/blogs/:id/ai-debate` | Optional | Public | Generate pro/con AI debate summary |
| `GET` | `/api/blogs/:id/quiz` | Optional | Public | Generate 5-question AI quiz for blog |
| `POST` | `/api/blogs/quiz/:id/submit`| ✅ | Any | Submit quiz answers & compute score |
| `GET` | `/api/blogs/:id/podcast` | Optional | Public | Generate AI podcast conversation transcript |
| `GET` | `/api/blogs/:id/versions` | ✅ | Author/Admin | Retrieve version history list |
| `POST` | `/api/blogs/:id/versions/:vId/restore` | ✅ | Author/Admin | Restore post state to specific snapshot |
| `GET` | `/api/blogs/flagged` | ✅ | Admin | Retrieve flagged post queue for moderation |
| `POST` | `/api/blogs/:id/dismiss-reports` | ✅ | Admin | Dismiss user reports for a post |

### 📚 Collection Routes (`/api/collections`)
| Method | Endpoint | Auth Required | Role | Description |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/api/collections` | Optional | Public | List public collections |
| `POST` | `/api/collections` | ✅ | Author/Admin | Create new collection |
| `GET` | `/api/collections/:slug` | Optional | Public | Get collection by slug |
| `PUT` | `/api/collections/:id` | ✅ | Author/Admin | Update collection details |
| `POST` | `/api/collections/:id/items` | ✅ | Author/Admin | Add blog to collection |
| `PUT` | `/api/collections/:id/reorder`| ✅ | Author/Admin | Update item sequence order |

### 🛡️ Admin & Moderation Routes (`/api/restricted-words` & `/api/users`)
| Method | Endpoint | Auth Required | Role | Description |
| :--- | :--- | :---: | :---: | :--- |
| `GET` | `/api/restricted-words` | ✅ | Admin | View blacklisted words list |
| `POST` | `/api/restricted-words` | ✅ | Admin | Add new restricted word |
| `DELETE`| `/api/restricted-words/:id` | ✅ | Admin | Remove restricted word |
| `GET` | `/api/users` | ✅ | Admin | Retrieve user user listing |
| `GET` | `/api/users/earnings-report` | ✅ | Admin | Compute global earnings statistics |
| `GET` | `/api/users/leaderboard` | Optional | Public | Get public creator leaderboard |

---

## 8. Non-Functional Requirements (NFRs)

### 8.1 Performance
- **API Response Latency**: Core blog fetching and recommendation APIs must execute with $P_{95} < 200\text{ms}$.
- **WebSocket Throughput**: Sockets must support simultaneous co-editing rooms with sub-50ms message broadcast latency.
- **Database Indexing**: Compound indexes on `{ slug: 1 }`, `{ curator: 1, createdAt: -1 }`, `{ status: 1, createdAt: -1 }`.

### 8.2 Security
- **Authentication**: JWT signed with secret, stored securely, and verified via auth middleware.
- **Password Hashing**: Cryptographic hashing via `bcryptjs` with salt factor 10.
- **Input Sanitization & Moderation**: Integrated regex restricted word filtering & Gemini toxic content classification.
- **Role Enforcement**: Middleware checks `requireRole(['admin'])` on sensitive administrative routes.

### 8.3 Design Aesthetics & Accessibility
- **Theme Support**: Dynamic light/dark theme switcher using standard CSS variables and Tailwind classes.
- **Micro-Animations**: Micro-interactions powered by Framer Motion.
- **Responsive Layout**: Fluid UI supporting mobile, tablet, and widescreen viewport sizes.

---
*End of Software Requirements Specification (SRS) Document.*
