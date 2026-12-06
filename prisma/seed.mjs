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

    const configuredAccounts = accounts.filter((account) => account.email && account.password);

    for (const account of configuredAccounts) {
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
    console.info(
        configuredAccounts.length === accounts.length
            ? "Branding defaults and initial Admin/Backoffice accounts are ready."
            : "Branding defaults are ready; account seeding skipped because credentials are not configured."
    );
} finally {
    await prisma.$disconnect();
}
