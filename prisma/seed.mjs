import {PrismaClient, UserRole} from "@prisma/client";
import {hash} from "bcryptjs";

const prisma = new PrismaClient();

const accounts = [
    {
        name: process.env.ADMIN_NAME || "Site Administrator",
        email: process.env.ADMIN_EMAIL?.trim().toLowerCase(),
        password: process.env.ADMIN_PASSWORD,
        role: UserRole.ADMIN,
    },
    {
        name: process.env.BACKOFFICE_NAME || "Backoffice User",
        email: process.env.BACKOFFICE_EMAIL?.trim().toLowerCase(),
        password: process.env.BACKOFFICE_PASSWORD,
        role: UserRole.BACKOFFICE,
    },
];

try {
    for (const account of accounts) {
        if (!account.email || !account.password) {
            throw new Error(
                "Set ADMIN_EMAIL, ADMIN_PASSWORD, BACKOFFICE_EMAIL, and BACKOFFICE_PASSWORD before seeding."
            );
        }
    }

    await prisma.websiteSettings.upsert({
        where: {id: "main"},
        create: {
            id: "main",
            businessName: "Royal's Common Yard",
            footerBusinessName: "Royal's Common Yard",
            browserPageTitle: "Royal's Common Yard",
            seoSiteName: "Royal's Common Yard",
            tagline: "A gathering place for life's good moments",
            heroTitle: "A little more room for what matters",
            heroDescription:
                "An open-air setting for unhurried afternoons, meaningful celebrations, and time together.",
            aboutContent:
                "Thoughtfully made for gatherings of every size, with fresh air, room to settle in, and the freedom to make the day your own.",
            timezone: "Asia/Kathmandu",
        },
        update: {},
    });

    for (const account of accounts) {
        const passwordHash = await hash(account.password, 12);
        await prisma.user.upsert({
            where: {email: account.email},
            create: {
                name: account.name,
                email: account.email,
                passwordHash,
                role: account.role,
            },
            update: {},
        });
    }
    console.info("Branding defaults and initial Admin/Backoffice accounts are ready.");
} finally {
    await prisma.$disconnect();
}
