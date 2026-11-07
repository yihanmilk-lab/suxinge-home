import type { PrismaClient } from '../generated/prisma/client.js';

export async function purgeExpired(db: PrismaClient, now = new Date()) {
  const results = await db.$transaction([
    db.safetyEvent.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.conversation.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.creation.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.session.deleteMany({ where: { expiresAt: { lte: now } } }),
    db.user.deleteMany({ where: { username: null, expiresAt: { lte: now } } }),
    db.authThrottle.deleteMany({ where: { expiresAt: { lte: now } } }),
  ]);
  return { safetyEvents: results[0].count, conversations: results[1].count, creations: results[2].count, sessions: results[3].count, users: results[4].count, authThrottles: results[5].count };
}
