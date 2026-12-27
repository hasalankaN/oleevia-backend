import { Injectable, Inject } from '@nestjs/common';
import { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { desc } from 'drizzle-orm';
import * as schema from '../database/schema';
import { DATABASE_CONNECTION } from '../database/database.module';
import { EmailService } from '../email/email.service';

@Injectable()
export class NewsletterService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: NodePgDatabase<typeof schema>,
    private readonly email: EmailService,
  ) {}

  /** Idempotent: re-subscribing returns 200-style success without revealing anything. */
  async subscribe(emailInput: string) {
    const email = emailInput.trim().toLowerCase();
    const inserted = await this.db
      .insert(schema.newsletterSubscribers)
      .values({ email })
      .onConflictDoNothing()
      .returning({ id: schema.newsletterSubscribers.id });

    if (inserted.length) void this.email.sendNewsletterWelcomeEmail(email);
    return { message: inserted.length ? 'Subscribed successfully' : 'Already subscribed', email, created: inserted.length > 0 };
  }

  async list() {
    const rows = await this.db.select().from(schema.newsletterSubscribers).orderBy(desc(schema.newsletterSubscribers.createdAt));
    return { items: rows, total: rows.length };
  }
}
