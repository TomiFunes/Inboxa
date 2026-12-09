import "server-only";
import { getDb } from "@/lib/db";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import {
  MAX_PERSONAL_SENDERS,
  type SenderStore,
  type AddResult,
} from "./store";

/** The real store: table `remitentes_personales`. */
export class PrismaSenderStore implements SenderStore {
  private readonly limit: number;

  constructor(
    private readonly db: PrismaClient = getDb(),
    { limit = MAX_PERSONAL_SENDERS }: { limit?: number } = {},
  ) {
    this.limit = limit;
  }

  async list(userId: string) {
    return this.db.personalSender.findMany({
      where: { userId },
      select: { id: true, email: true },
      orderBy: { email: "asc" },
    });
  }

  async add(userId: string, email: string): Promise<AddResult> {
    const existing = await this.db.personalSender.findUnique({
      where: { userId_email: { userId, email } },
      select: { id: true },
    });
    if (existing) return "already-added";
    if ((await this.db.personalSender.count({ where: { userId } })) >= this.limit) {
      return "limit";
    }
    // The limit is approximate if two requests arrive at once (it can go over by one).
    try {
      await this.db.personalSender.create({ data: { userId, email } });
      return "added";
    } catch (error) {
      // P2002 = another simultaneous request added it first: the unique index prevented the duplicate.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return "already-added";
      }
      throw error;
    }
  }

  async remove(userId: string, id: string) {
    await this.db.personalSender.deleteMany({ where: { id, userId } });
  }
}
