import {BookingStatus, PostStatus, PrismaClient, UserRole} from "@prisma/client";
import {hash} from "bcryptjs";

const prisma = new PrismaClient();
const kathmanduOffsetMinutes = 5 * 60 + 45;
const demoNotePrefix = "[demo-seed] ";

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

const demoPosts = [
    {
        title: "Welcome to Royal's Common Yard",
        slug: "welcome-to-royals-common-yard",
        category: "Announcement",
        excerpt:
            "A welcoming place to gather, celebrate, and make room for life's good moments.",
        content:
            "<p>Welcome to Royal's Common Yard, a place to slow down, come together, and make room for what matters.</p><p>Whether you are planning a celebration, catching up with friends, or simply looking for a change of pace, we hope the yard feels like a natural place to spend time well.</p><h2>Make yourself at home</h2><p>Explore the space, see what is happening, and get in touch with our team to start planning your visit.</p>",
        featuredImage:
            "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?auto=format&fit=crop&w=1600&q=85",
        publishedOn: "2026-11-01",
        seoDescription:
            "Meet Royal's Common Yard, a welcoming place for gatherings, celebrations, and good moments together.",
    },
    {
        title: "A Perfect Place for Your Next Gathering",
        slug: "a-perfect-place-for-your-next-gathering",
        category: "Events",
        excerpt:
            "Bring your people together in a relaxed setting made for shared moments.",
        content:
            "<p>The best gatherings leave room for conversation, laughter, and the unexpected moments that become the stories everyone remembers.</p><p>Royal's Common Yard offers a welcoming setting for celebrations and time together. Start with the occasion, the people you want around you, and the feeling you hope to create. Our team can help you explore the possibilities.</p><h2>Let's plan something meaningful</h2><p>Tell us a little about your gathering and preferred date, and contact us directly to discuss the details.</p>",
        featuredImage:
            "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=1600&q=85",
        publishedOn: "2026-11-12",
        seoDescription:
            "Discover a relaxed setting for celebrations and gatherings at Royal's Common Yard.",
    },
    {
        title: "Make Time for Yourself",
        slug: "make-time-for-yourself",
        category: "Lifestyle",
        excerpt:
            "A gentle reminder to pause, take a breath, and enjoy a change of pace.",
        content:
            "<p>A full calendar can make it easy to put everything else first. Every so often, leave a little space in the day for yourself.</p><p>Step outside, take a slower lunch, or meet someone you have been meaning to see. Small pauses can make an ordinary day feel more considered.</p><h2>A little room to reset</h2><p>When you are ready for a change of scene, Royal's Common Yard is here as a welcoming place to spend a little time well.</p>",
        featuredImage:
            "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?auto=format&fit=crop&w=1600&q=85",
        publishedOn: "2026-11-22",
        seoDescription:
            "Make a little time to pause, reconnect, and enjoy a change of pace.",
    },
    {
        title: "December Availability Now Open",
        slug: "december-availability-now-open",
        category: "Updates",
        excerpt:
            "December dates are available to explore. Check the calendar and contact us directly to enquire.",
        content:
            "<p>Planning a December get-together? Our availability calendar now shows the dates and times currently marked as available.</p><p>Availability can change, so please contact Royal's Common Yard directly to confirm a date and talk through your plans. The website does not take bookings.</p><h2>Start with a date</h2><p>Visit the availability page, find a time that suits your group, and get in touch by phone or WhatsApp to make an enquiry.</p>",
        featuredImage:
            "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1600&q=85",
        publishedOn: "2026-12-01",
        seoDescription:
            "Explore December availability at Royal's Common Yard and contact the business directly to enquire.",
    },
    {
        title: "Something Special Is Coming Soon",
        slug: "something-special-is-coming-soon",
        category: "Events",
        excerpt:
            "We are putting the finishing touches on something worth looking forward to.",
        content:
            "<p>We are working on a new way to bring people together at Royal's Common Yard.</p><p>There is more to share soon. In the meantime, keep an eye on this space and get in touch if you would like to hear from us.</p>",
        featuredImage:
            "https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1600&q=85",
        draftedOn: "2026-12-06",
        seoDescription:
            "A new gathering is in the works at Royal's Common Yard. More details coming soon.",
    },
];

const demoAvailability = [
    {
        date: "2026-12-08",
        openingTime: "10:00",
        closingTime: "17:00",
        breaks: [["11:00", "13:00"], ["14:00", "16:00"]],
        booking: ["16:00", "17:00"],
        blocks: [],
    },
    {
        date: "2026-12-09",
        openingTime: "10:00",
        closingTime: "20:00",
        breaks: [["11:00", "13:00"], ["14:00", "16:00"], ["17:00", "19:00"]],
        booking: ["16:00", "17:00"],
        blocks: [["19:00", "20:00"]],
    },
    ...["2026-12-10", "2026-12-11", "2026-12-12"].map((date) => ({
        date,
        openingTime: "10:00",
        closingTime: "17:00",
        breaks: [["11:00", "13:00"], ["14:00", "16:00"]],
        booking: ["16:00", "17:00"],
        blocks: [],
    })),
    {
        date: "2026-12-13",
        openingTime: "10:00",
        closingTime: "17:00",
        breaks: [["11:00", "13:00"], ["14:00", "16:00"]],
        booking: null,
        blocks: [["16:00", "17:00"]],
    },
    {
        date: "2026-12-14",
        openingTime: "10:00",
        closingTime: "14:00",
        breaks: [["11:00", "13:00"]],
        booking: null,
        blocks: [],
    },
];

function kathmanduDate(date, time) {
    const [year, month, day] = date.split("-").map(Number);
    const [hour, minute] = time.split(":").map(Number);
    return new Date(
        Date.UTC(year, month - 1, day, hour, minute) -
            kathmanduOffsetMinutes * 60_000,
    );
}

function slotDate(date) {
    return new Date(`${date}T00:00:00.000Z`);
}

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

    await Promise.all(configuredAccounts.map(async (account) => {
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
    }));

    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const admin = adminEmail
        ? await prisma.user.findUnique({where: {email: adminEmail}})
        : await prisma.user.findFirst({
              where: {role: UserRole.ADMIN, isActive: true},
              orderBy: {createdAt: "asc"},
          });
    if (!admin?.isActive || admin.role !== UserRole.ADMIN) {
        throw new Error(
            "Demo content requires an active Admin. Configure ADMIN_EMAIL and credentials, or create an active Admin account first.",
        );
    }

    const categoryNames = [...new Set(demoPosts.map((post) => post.category))];
    const categories = new Map(
        await Promise.all(categoryNames.map(async (name) => [
            name,
            await prisma.category.upsert({
                where: {name},
                create: {
                    name,
                    slug: name.toLowerCase().replaceAll(" ", "-"),
                },
                update: {},
            }),
        ])),
    );

    const postResults = await Promise.all(demoPosts.map(async (post) => {
        const existing = await prisma.post.findUnique({
            where: {slug: post.slug},
            select: {id: true},
        });
        if (existing) return {slug: post.slug, created: false};

        const publishedAt = post.publishedOn
            ? kathmanduDate(post.publishedOn, "10:00")
            : null;
        try {
            await prisma.post.create({
                data: {
                    title: post.title,
                    slug: post.slug,
                    content: post.content,
                    excerpt: post.excerpt,
                    featuredImage: post.featuredImage,
                    seoTitle: post.title,
                    seoDescription: post.seoDescription,
                    status: publishedAt ? PostStatus.PUBLISHED : PostStatus.DRAFT,
                    publishedAt,
                    createdAt: publishedAt ?? kathmanduDate(post.draftedOn, "10:00"),
                    authorId: admin.id,
                    categories: {connect: {id: categories.get(post.category).id}},
                },
            });
            return {slug: post.slug, created: true};
        } catch (error) {
            if (error?.code === "P2002") {
                return {slug: post.slug, created: false};
            }
            throw error;
        }
    }));
    const createdPosts = postResults
        .filter((result) => result.created)
        .map((result) => result.slug);
    const skippedPosts = postResults
        .filter((result) => !result.created)
        .map((result) => result.slug);

    await prisma.schedulingSettings.upsert({
        where: {id: "main"},
        create: {id: "main", timezone: "Asia/Kathmandu"},
        update: {},
    });
    await prisma.operatingHours.createMany({
        data: Array.from({length: 7}, (_, dayOfWeek) => ({
            dayOfWeek,
            isOpen: false,
        })),
        skipDuplicates: true,
    });

    const availabilityResults = await Promise.all(
        demoAvailability.map((day) =>
            prisma.$transaction(async (transaction) => {
        const date = slotDate(day.date);
        const existingException = await transaction.scheduleException.findUnique({
            where: {date},
        });
        if (existingException) {
            return {scheduleSkipped: true};
        }
        const existingBookings = await transaction.booking.count({
            where: {date, status: BookingStatus.CONFIRMED},
        });
        const existingBlocks = await transaction.availabilityBlock.count({
            where: {date},
        });
        if (existingBookings || existingBlocks) {
            return {scheduleSkipped: true};
        }
        await transaction.scheduleException.create({
            data: {
                date,
                isClosed: false,
                customOpeningTime: day.openingTime,
                customClosingTime: day.closingTime,
                note: `${demoNotePrefix}Demo availability window. No customer booking is implied by available periods.`,
                createdById: admin.id,
                updatedById: admin.id,
                breaks: {
                    create: day.breaks.map(([startTime, endTime]) => ({
                        startTime,
                        endTime,
                    })),
                },
            },
        });

        let bookingCreated = null;
        let bookingSkipped = null;
        if (day.booking) {
            const [startTime, endTime] = day.booking;
            const existing = await transaction.booking.findFirst({
                where: {date, startTime, endTime},
                select: {id: true},
            });
            if (existing) {
                bookingSkipped = `${day.date} ${startTime}`;
            } else {
                const conflicting = await transaction.booking.findFirst({
                    where: {
                        date,
                        status: BookingStatus.CONFIRMED,
                        startTime: {lt: endTime},
                        endTime: {gt: startTime},
                    },
                    select: {id: true},
                });
                if (conflicting) {
                    bookingSkipped = `${day.date} ${startTime}`;
                } else {
                    const note =
                        `${demoNotePrefix}Demo status only. No customer booking or customer record is associated with this period.`;
                    await transaction.booking.create({
                        data: {
                            date,
                            startTime,
                            endTime,
                            status: BookingStatus.CONFIRMED,
                            internalNote: note,
                            createdById: admin.id,
                            updatedById: admin.id,
                            history: {
                                create: {
                                    previousStatus: null,
                                    newStatus: BookingStatus.CONFIRMED,
                                    changedById: admin.id,
                                    note,
                                },
                            },
                        },
                    });
                    bookingCreated = `${day.date} ${startTime}`;
                }
            }
        }

        const blockResults = await Promise.all(day.blocks.map(async ([startTime, endTime]) => {
            const existing = await transaction.availabilityBlock.findFirst({
                where: {date, startTime, endTime},
                select: {id: true},
            });
            if (existing) {
                return {created: false, value: `${day.date} ${startTime}`};
            }
            const conflictingBooking = await transaction.booking.findFirst({
                where: {
                    date,
                    status: BookingStatus.CONFIRMED,
                    startTime: {lt: endTime},
                    endTime: {gt: startTime},
                },
                select: {id: true},
            });
            const conflictingBlock = await transaction.availabilityBlock.findFirst({
                where: {
                    date,
                    startTime: {lt: endTime},
                    endTime: {gt: startTime},
                },
                select: {id: true},
            });
            if (conflictingBooking || conflictingBlock) {
                return {created: false, value: `${day.date} ${startTime}`};
            }
            await transaction.availabilityBlock.create({
                data: {
                    date,
                    startTime,
                    endTime,
                    internalNote: `${demoNotePrefix}This demo period is intentionally unavailable.`,
                    createdById: admin.id,
                    updatedById: admin.id,
                },
            });
            return {created: true, value: `${day.date} ${startTime}`};
        }));
        return {
            scheduleSkipped: false,
            bookingCreated,
            bookingSkipped,
            blockResults,
        };
            }),
        ),
    );
    const createdBookings = availabilityResults
        .flatMap((result) => result.bookingCreated ? [result.bookingCreated] : []);
    const skippedBookings = availabilityResults
        .flatMap((result) => result.bookingSkipped ? [result.bookingSkipped] : []);
    const createdBlocks = availabilityResults.flatMap((result) =>
        result.blockResults?.filter((block) => block.created).map((block) => block.value) ?? [],
    );
    const skippedBlocks = availabilityResults.flatMap((result) =>
        result.blockResults?.filter((block) => !block.created).map((block) => block.value) ?? [],
    );
    const skippedSchedules = availabilityResults.filter(
        (result) => result.scheduleSkipped,
    );

    console.info(
        JSON.stringify(
            {
                accountsConfigured: configuredAccounts.length,
                postsCreated: createdPosts.length,
                postsSkipped: skippedPosts.length,
                bookingsCreated: createdBookings.length,
                bookingsSkipped: skippedBookings.length,
                blockedPeriodsCreated: createdBlocks.length,
                blockedPeriodsSkipped: skippedBlocks.length,
                schedulesSkipped: skippedSchedules.length,
            },
            null,
            2,
        ),
    );
} finally {
    await prisma.$disconnect();
}
