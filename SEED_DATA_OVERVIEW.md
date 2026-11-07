# Seed Data Overview

This document describes the seed data structure for the Date&Innovate platform. The seed scripts populate a realistic network of students for demonstration and development purposes.

## Seed Scripts

| Script | Purpose |
|--------|---------|
| `server/scripts/seed.ts` | Main seed script - creates ~1000 demo users, connections, groups, boards, drops, notifications, and all graph data |
| `server/scripts/seed-sayem.ts` | Sayem Ahmad's personal seed - creates a rich user with specific connection patterns (run after `seed.ts`) |

## Database Schema

### Core Entities

| Table | Description | Records Seeding |
|-------|-------------|-----------------|
| `colleges` | Academic institutions | 10 colleges + Gmail (global) |
| `skills` | Technical skills taxonomy | 50 skills across 5 categories |
| `interests` | Interest domains | 34 interests across 4 categories |
| `users` | Student profiles | 1000 users (seed.ts) + 1 (seed-sayem.ts) |
| `work_items` | Portfolio projects | ~800 items |
| `drops` | Student updates/posts | 10 drops |
| `drop_votes` | Drop reactions + spark votes | ~40 votes (up/down/toggle) |
| `groups` | Project teams/spark rooms | ~50 groups |
| `board_postings` | Recruitment postings | ~100 postings |
| `connections` | Bi-directional connections | ~5000 pairs |
| `connection_edges` | Graph edges (bidirectional) | ~10000 edges |
| `recommendations` | Precomputed peer recommendations | ~2000 records |
| `notifications` | Spark notifications | ~50 pending (40 general + drops) |

## Seed Data Composition (seed.ts)

### Colleges (10)
- IIT Bombay (iitb.ac.in), IIT Delhi (iitd.ac.in), NIT Trichy (nitt.edu), BITS Pilani (bits-pilani.ac.in), VIT (vit.ac.in), DTU (dtu.ac.in), IIT Madras (iitm.ac.in), Jadavpur University (jadavpuruniversity.in), SRM IST (srmist.edu.in), IIIT Hyderabad (iiit.ac.in)
- Gmail community (gmail.com) for external users

### Primary Demo User: Alex Sharma (alex@iitb.ac.in)
**Profile:**
- Name: Alex Sharma
- College: IIT Bombay (year 3, Computer Science)
- Branch: Computer Science & Engineering
- Bio: Full-stack engineer passionate about distributed systems, microservices, and AI-driven collaborative apps.
- Looking for: both (projects and events)

**Skills (verified):**
- React.js (advanced)
- Node.js (advanced)
- TypeScript (advanced)
- PostgreSQL (intermediate)
- Docker (intermediate)

**Interests:**
- Artificial Intelligence, Hackathons, Open Source Contributing, Cloud Computing

**Work Items:**
1. **Campus Connect Platform** - React, TypeScript, Node.js, Redis, PostgreSQL
2. **AI Study Assistant** - Python, FastAPI, PyTorch, LangChain

### Core Network (Users 1-15)
15 direct connections with diverse skills and backgrounds:

| # | Name | Email | College | Key Skills | Branch |
|---|------|-------|---------|------------|--------|
| 1 | Priya Patel | priya@iitb.ac.in | IITB | UI Design, React.js, Figma | Design & Interaction |
| 2 | Sneha Reddy | sneha@bits-pilani.ac.in | BITS Pilani | Flutter, React Native, Firebase | IT |
| 3 | Rohan Mehta | rohan@iitb.ac.in | IITB | ML, PyTorch, C++ | Electrical |
| 4 | Ananya Iyer | ananya@iitb.ac.in | IITB | C++, Go, Redis | CSE |
| 5 | Kabir Verma | kabir@iitd.ac.in | IITD | React, Docker, AWS | CSE |
| 6 | Vikram Malhotra | vikram@dtu.ac.in | DTU | Python, Kubernetes | IT |
| 7 | Neha Sen | neha@vit.ac.in | VIT | UI Design, Figma | Design |
| 8 | Dev Gupta | dev@iitm.ac.in | IITM | Next.js, GraphQL | CSE |
| 9 | Aisha Khan | aisha@nitt.edu | NIT Trichy | Python, Data Analysis | DS&AI |
| 10 | Manish Rao | manish@iiit.ac.in | IIIT Hyderabad | Java, Spring Boot | CSE |
| 11 | Tanvi Joshi | tanvi@iitb.ac.in | IITB | React, PostgreSQL | CSE |
| 12 | Aryan Deshmukh | aryan@iitb.ac.in | IITB | TensorFlow, Deep Learning | Electrical |
| 13 | Diya Bhat | diya@gmail.com | Global | Product Management | Design |
| 14 | Karan Mittal | karan@bits-pilani.ac.in | BITS | Rust, Blockchain | CSE |
| 15 | Pooja Nair | pooja@iitd.ac.in | IITD | TypeScript, GraphQL | IT |

### Groups (48 total)
- **SparkRooms**: Alex Web Architecture Guild (created from a spark)
- **Project Teams** (47 total): Full-Stack Web Innovators, AI Agents Lab, IoT Systems, Hackathon Titans, Drone Team, DevOps Guild, Mobile Studio, Web3 Collective, FinTech Lab, UI/UX Workshop, Open-Source Dev Ecosystem, Cybersecurity Guild, etc.

### Board Postings (~100 total)
- **30 matched to Alex**: Postings aligned with his React/Node.js/TypeScript/Docker skills
- **70 general**: Various tech roles including Flutter, Rust, AI/ML, Security

### Drops (10 total)
10 student posts with sparks (peer reactions):

| Drop Author | Content Preview | Spark Votes |
|-------------|-----------------|-------------|
| Alex Sharma | React component library with TypeScript | 2-3 sparks |
| Priya Patel | AI study assistant flashcard generator | 2-3 sparks |
| Sneha Reddy | Campus event coordination app | 2-3 sparks |
| Kabir Verma | pgvector similarity search notes | 2-3 sparks |
| Rohan Mehta | Real-time WebSocket microservice | 2-3 sparks |
| Ananya Iyer | ONNX quantized models analysis | 2-3 sparks |
| Dev Gupta | Microservices architecture update | 2-3 sparks |
| Tanvi Joshi | Blockchain credential system | 2-3 sparks |
| Aisha Khan | Data processing CLI tool | 2-3 sparks |
| Aryan Deshmukh | Hack victory announcement | 2-3 sparks |

### Notifications (~40 pending)
Spark notifications sent to drop authors when peers react:
- `drop_spark` type notifications for pending reactions
- Include voter name, drop snippet, actor details

### Connection Graph
- **1st degree**: Alex has 15 direct accepted friends
- **2nd degree**: Each direct friend connected to ~8 unique students (120 total unique 2nd degree)
- **Mutually connected candidates**: 10 students with multiple mutuals with Alex
- **Cluster formation**: 400 interconnections forming cliques
- **Incoming pending requests**: 5 users waiting for Alex's acceptance
- **Outgoing pending requests**: 3 requests Alex has sent

### Recommendations
- **Similarity recommendations**: ~40 candidates via vector cosine similarity
- **Second-degree recommendations**: ~40 friends-of-friends with hybrid scores

## Seed Data Composition (seed-sayem.ts)

### Sayem Ahmad (sayem@nitsri.ac.in)
**Profile:**
- Name: Sayem Ahmad
- College: NIT Srinagar (year 3, Computer Science)
- Bio: Full-stack developer from NIT Srinagar. Interested in distributed systems, AI tooling, building real-world platforms.

**Skills:**
- TypeScript (advanced), React.js (advanced), Node.js (advanced)
- Python (intermediate), Docker (intermediate), PostgreSQL (intermediate)

**Interests:**
- Artificial Intelligence, Hackathons, Open Source Contributing, Cloud Computing

**Work Items:**
1. **Synapse** - Student collaboration platform (React, Node.js, PostgreSQL, Docker, Redis)
2. **AI Resume Analyzer** - Resume parsing with similarity scoring (Python, FastAPI, pgvector)

### Specific Connections Created
- **Direct friends (6)**: Alex + 5 of Alex's core friends
- **2nd-degree network**: Up to 20 users visible via mutual connections
- **Incoming connection requests**: 3 random users
- **Outgoing connection requests**: 3 random users

### Groups & Communities
- **Community created**: NIT Srinagar Tech Circle (1000 members max)
- **Group created**: Sayem Open-Source Dev Squad with 4 slots (1 filled)
- **Board posting**: React + TypeScript Component Library Contributor
- **Incoming join requests**: 2 to the board posting
- **Groups joined**: 3 existing open groups as member
- **Group invite**: Pending invite from Alex to his Web Architecture Guild

### Drops & Sparks
- **User drops**: 1 drop by Sayem
- **Drop votes (sparks)**: 2 up-votes with pending status
- **Spark notifications**: 2 notifications for drop sparks

### Notifications
- Drop spark notifications with pending status

### Recommendations
- Precomputed second-degree recommendations cached in Redis
- ~20 2nd-degree candidates via mutual connections

## Running the Seed Scripts

```bash
# Seed main demo network (~1000 users)
npm run seed

# Seed Sayem Ahmad's personal network (requires seed.ts run first)
npm run seed:sayem
```

## Environment Variables Required

| Variable | Purpose |
|----------|---------|
| `DATABASE_URL` | Primary PostgreSQL connection (port 5432) |
| `REDIS_URL` | Redis instance for BullMQ queues |
| `JWT_SECRET` | JWT signing key |
| `REC_SERVICE_URL` | Recommendation service endpoint |

## Data Flow Summary

```
Colleges (10) + Skills (50) + Interests (34)
           ↓
Users (1000+) → UserSkills (~3000) → UserInterests (~4000)
           ↓
Connections (~5000) → ConnectionEdges (~10000)
           ↓
Groups (~50) + BoardPostings (~100) + Drops (10) + DropVotes (~40)
           ↓
JoinRequests + Notifications (~50)
           ↓
Recommendations (2000+) cached in Redis
```