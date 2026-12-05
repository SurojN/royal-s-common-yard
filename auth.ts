import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { UserRole } from "@prisma/client";
import { compare } from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  pages: { signIn: "/backoffice/login" },
  session: { strategy: "jwt" },
  providers: [
    Credentials({
      credentials: { email: {}, password: { type: "password" } },
      async authorize(credentials) {
        const parsed = credentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;

        const email = parsed.data.email.trim().toLowerCase();
        const now = new Date();
        const allowed = await prisma.$transaction(async (transaction) => {
          const current = await transaction.authRateLimit.findUnique({
            where: { identifier: email },
          });
          if (
            current &&
            now.getTime() - current.windowStartedAt.getTime() <
              15 * 60 * 1000 &&
            current.failures >= 5
          )
            return false;

          await transaction.authRateLimit.upsert({
            where: { identifier: email },
            create: { identifier: email, failures: 1, windowStartedAt: now },
            update:
              current &&
              now.getTime() - current.windowStartedAt.getTime() < 15 * 60 * 1000
                ? { failures: { increment: 1 } }
                : { failures: 1, windowStartedAt: now },
          });
          return true;
        });
        if (!allowed) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (
          !user?.isActive ||
          !(await compare(parsed.data.password, user.passwordHash))
        )
          return null;

        await prisma.authRateLimit.deleteMany({ where: { identifier: email } });

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
      } else if (token.sub) {
        const account = await prisma.user.findUnique({
          where: { id: token.sub },
          select: { role: true, isActive: true },
        });
        if (!account?.isActive) {
          token.sub = undefined;
          token.role = undefined;
        } else {
          token.role = account.role;
        }
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub ?? "";
        session.user.role =
          token.role === UserRole.ADMIN ? UserRole.ADMIN : UserRole.BACKOFFICE;
      }
      return session;
    },
  },
});
