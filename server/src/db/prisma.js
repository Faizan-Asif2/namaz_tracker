import { PrismaClient } from '@prisma/client';

// Create one shared Prisma client so the whole server reuses the same connection pool
// instead of opening a new pool on every request.
const prisma = new PrismaClient();

export default prisma;
