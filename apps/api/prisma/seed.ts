import bcrypt from "bcryptjs";
import crypto from "crypto";
import dotenv from "dotenv";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { PrismaClient } from "@prisma/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../.env") });
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });

const prisma = new PrismaClient();

export async function seedDatabase(
  client: PrismaClient,
  password: string,
  options?: { storageBaseDir?: string },
) {
  const passwordHash = await bcrypt.hash(password, 12);
  const storageBaseDir =
    options?.storageBaseDir ??
    path.resolve(__dirname, "../", process.env.LOCAL_UPLOAD_DIR || "./storage/uploads");

  // 1. Organisations
  const alpha = await client.organisation.upsert({
    where: { id: "org-alpha" },
    update: {},
    create: {
      id: "org-alpha",
      name: "Organisation Alpha",
      slug: "alpha",
      code: "ALPHA",
      region: "Bengaluru Residential Portfolio",
      description: "Independent development organisation overseeing Cedar Heights.",
    },
  });

  const beta = await client.organisation.upsert({
    where: { id: "org-beta" },
    update: {},
    create: {
      id: "org-beta",
      name: "Organisation Beta",
      slug: "beta",
      code: "BETA",
      region: "Pune Residential Portfolio",
      description: "Independent development organisation overseeing Maple Court.",
    },
  });

  // 2. Users + Explicit Memberships
  const seedAccounts = [
    {
      id: "usr-alpha-designer",
      membershipId: "mem-alpha-designer",
      name: "Maya Nair",
      email: "alpha.designer@cedar.example",
      title: "Lead Project Architect",
      initials: "MN",
      organisationId: alpha.id,
      role: "designer" as const,
      department: "Design" as const,
    },
    {
      id: "usr-alpha-reviewer",
      membershipId: "mem-alpha-reviewer",
      name: "David Chen",
      email: "alpha.reviewer@cedar.example",
      title: "Development Director",
      initials: "DC",
      organisationId: alpha.id,
      role: "reviewer" as const,
      department: "Commercial" as const,
    },
    {
      id: "usr-alpha-marketing",
      membershipId: "mem-alpha-marketing",
      name: "Priya Sharma",
      email: "alpha.marketing@cedar.example",
      title: "Head of Brand & Launch",
      initials: "PS",
      organisationId: alpha.id,
      role: "marketing" as const,
      department: "Marketing" as const,
    },
    {
      id: "usr-alpha-sales",
      membershipId: "mem-alpha-sales",
      name: "Rohan Mehta",
      email: "alpha.sales@cedar.example",
      title: "Sales Gallery Lead",
      initials: "RM",
      organisationId: alpha.id,
      role: "sales" as const,
      department: "Sales" as const,
    },
    {
      id: "usr-beta-reviewer",
      membershipId: "mem-beta-reviewer",
      name: "Hannah Brooks",
      email: "beta.reviewer@maple.example",
      title: "Project Governance Reviewer",
      initials: "HB",
      organisationId: beta.id,
      role: "reviewer" as const,
      department: "Commercial" as const,
    },
  ];

  for (const acc of seedAccounts) {
    await client.user.upsert({
      where: { email: acc.email },
      update: { passwordHash, isActive: true },
      create: {
        id: acc.id,
        name: acc.name,
        email: acc.email,
        passwordHash,
        title: acc.title,
        initials: acc.initials,
      },
    });

    await client.membership.upsert({
      where: {
        userId_organisationId: {
          userId: acc.id,
          organisationId: acc.organisationId,
        },
      },
      update: { role: acc.role, department: acc.department, isActive: true },
      create: {
        id: acc.membershipId,
        userId: acc.id,
        organisationId: acc.organisationId,
        role: acc.role,
        department: acc.department,
      },
    });
  }

  // 3. Projects
  await client.project.upsert({
    where: { id: "prj-cedar-heights" },
    update: {},
    create: {
      id: "prj-cedar-heights",
      organisationId: alpha.id,
      code: "CH-01",
      name: "Cedar Heights",
      location: "North Corridor, Plot 14",
      assetType: "Mid-rise Residential",
      stage: "DESIGN_REVISION",
      leadName: "Maya Nair",
      summary:
        "Multi-wing residential development with central clubhouse and dedicated sales gallery. Revision v2.0 proposes facade, amenity footprint, and opening date updates awaiting formal approval.",
      baselineVersionNumber: "v1.0",
      latestVersionNumber: "v2.0",
      entranceFacade: "Limestone (v2.0 pending: Terracotta)",
      clubhouseArea: "1,200 sqm (v2.0 pending: 1,350 sqm)",
      salesGalleryOpening: "15 March 2027 (v2.0 pending: 22 March 2027)",
      apartmentMix: "2 BHK and 3 BHK",
      updatedAt: new Date("2027-01-24T10:15:00Z"),
    },
  });

  await client.project.upsert({
    where: { id: "prj-maple-court" },
    update: {},
    create: {
      id: "prj-maple-court",
      organisationId: beta.id,
      code: "MC-01",
      name: "Maple Court",
      location: "Westside Avenue, Block B",
      assetType: "Boutique Residential",
      stage: "BASELINE_ISSUED",
      leadName: "Hannah Brooks",
      summary:
        "Low-density residential scheme currently operating on its issued v1.0 baseline project brief. No revised drafts have been uploaded for comparison.",
      baselineVersionNumber: "v1.0",
      latestVersionNumber: "v1.0",
      entranceFacade: "Brick",
      clubhouseArea: "800 sqm",
      salesGalleryOpening: "10 April 2027",
      updatedAt: new Date("2027-01-18T14:20:00Z"),
    },
  });

  // 4. Documents
  await client.document.upsert({
    where: { id: "doc-cedar-brief" },
    update: {},
    create: {
      id: "doc-cedar-brief",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      title: "Cedar Heights — Project Brief",
      category: "PROJECT_BRIEF",
      latestVersionId: "ver-cedar-v2",
      updatedAt: new Date("2027-01-24T10:15:00Z"),
    },
  });

  await client.document.upsert({
    where: { id: "doc-maple-brief" },
    update: {},
    create: {
      id: "doc-maple-brief",
      organisationId: beta.id,
      projectId: "prj-maple-court",
      title: "Maple Court — Project Brief",
      category: "PROJECT_BRIEF",
      latestVersionId: "ver-maple-v1",
      updatedAt: new Date("2027-01-18T14:20:00Z"),
    },
  });

  // 5. Document Versions + Clauses
  const versions = [
    {
      id: "ver-cedar-v1",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      documentId: "doc-cedar-brief",
      versionNumber: "v1.0",
      versionIndex: 1,
      fileName: "Cedar_Heights_Project_Brief_v1.txt",
      fileType: "txt" as const,
      fileSizeBytes: 1842,
      uploadedByUserId: "usr-alpha-designer",
      uploadedByName: "Maya Nair",
      uploadedByRole: "designer" as const,
      uploadedAt: new Date("2027-01-12T09:00:00Z"),
      note: "Initial issued baseline specification for Cedar Heights.",
      status: "baseline" as const,
      fullText: [
        "CEDAR HEIGHTS — PROJECT BRIEF (VERSION 1)",
        "Organisation: Organisation Alpha",
        "Status: Issued Baseline",
        "",
        "1.1 Entrance facade: Limestone",
        "2.3 Clubhouse area: 1,200 sqm",
        "3.1 Sales gallery opening: 15 March 2027",
        "4.2 Apartment mix: 2 BHK and 3 BHK",
      ].join("\n"),
      clauses: [
        { sectionRef: "Sec 1.1", label: "Entrance facade", value: "Limestone", rawText: "Entrance facade: Limestone", sortOrder: 1 },
        { sectionRef: "Sec 2.3", label: "Clubhouse area", value: "1,200 sqm", rawText: "Clubhouse area: 1,200 sqm", sortOrder: 2 },
        { sectionRef: "Sec 3.1", label: "Sales gallery opening", value: "15 March 2027", rawText: "Sales gallery opening: 15 March 2027", sortOrder: 3 },
        { sectionRef: "Sec 4.2", label: "Apartment mix", value: "2 BHK and 3 BHK", rawText: "Apartment mix: 2 BHK and 3 BHK", sortOrder: 4 },
      ],
    },
    {
      id: "ver-cedar-v2",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      documentId: "doc-cedar-brief",
      versionNumber: "v2.0",
      versionIndex: 2,
      fileName: "Cedar_Heights_Project_Brief_v2.txt",
      fileType: "txt" as const,
      fileSizeBytes: 1965,
      uploadedByUserId: "usr-alpha-designer",
      uploadedByName: "Maya Nair",
      uploadedByRole: "designer" as const,
      uploadedAt: new Date("2027-01-24T10:15:00Z"),
      note: "Updated entrance facade material, expanded clubhouse footprint, and revised gallery opening date.",
      status: "compared" as const,
      fullText: [
        "CEDAR HEIGHTS — PROJECT BRIEF (VERSION 2)",
        "Organisation: Organisation Alpha",
        "Status: Revised Draft (Pending Approval)",
        "",
        "1.1 Entrance facade: Terracotta",
        "2.3 Clubhouse area: 1,350 sqm",
        "3.1 Sales gallery opening: 22 March 2027",
        "4.2 Apartment mix: Unchanged — 2 BHK and 3 BHK",
      ].join("\n"),
      clauses: [
        { sectionRef: "Sec 1.1", label: "Entrance facade", value: "Terracotta", rawText: "Entrance facade: Terracotta", sortOrder: 1 },
        { sectionRef: "Sec 2.3", label: "Clubhouse area", value: "1,350 sqm", rawText: "Clubhouse area: 1,350 sqm", sortOrder: 2 },
        { sectionRef: "Sec 3.1", label: "Sales gallery opening", value: "22 March 2027", rawText: "Sales gallery opening: 22 March 2027", sortOrder: 3 },
        { sectionRef: "Sec 4.2", label: "Apartment mix", value: "Unchanged — 2 BHK and 3 BHK", rawText: "Apartment mix: Unchanged — 2 BHK and 3 BHK", sortOrder: 4 },
      ],
    },
    {
      id: "ver-maple-v1",
      organisationId: beta.id,
      projectId: "prj-maple-court",
      documentId: "doc-maple-brief",
      versionNumber: "v1.0",
      versionIndex: 1,
      fileName: "Maple_Court_Project_Brief_v1.txt",
      fileType: "txt" as const,
      fileSizeBytes: 1410,
      uploadedByUserId: "usr-beta-reviewer",
      uploadedByName: "Hannah Brooks",
      uploadedByRole: "reviewer" as const,
      uploadedAt: new Date("2027-01-18T14:20:00Z"),
      note: "Initial issued baseline brief for Maple Court.",
      status: "baseline" as const,
      fullText: [
        "MAPLE COURT — PROJECT BRIEF (VERSION 1)",
        "Organisation: Organisation Beta",
        "Status: Issued Baseline",
        "",
        "1.1 Entrance facade: Brick",
        "2.3 Clubhouse area: 800 sqm",
        "3.1 Sales gallery opening: 10 April 2027",
      ].join("\n"),
      clauses: [
        { sectionRef: "Sec 1.1", label: "Entrance facade", value: "Brick", rawText: "Entrance facade: Brick", sortOrder: 1 },
        { sectionRef: "Sec 2.3", label: "Clubhouse area", value: "800 sqm", rawText: "Clubhouse area: 800 sqm", sortOrder: 2 },
        { sectionRef: "Sec 3.1", label: "Sales gallery opening", value: "10 April 2027", rawText: "Sales gallery opening: 10 April 2027", sortOrder: 3 },
      ],
    },
  ];

  for (const ver of versions) {
    const { clauses, ...versionData } = ver;
    const rawBuffer = Buffer.from(versionData.fullText, "utf-8");
    const checksumSha256 = crypto.createHash("sha256").update(rawBuffer).digest("hex");
    const storageKey = `${versionData.organisationId}/${versionData.projectId}/seed-${versionData.id}.txt`;
    const filePath = path.resolve(storageBaseDir, storageKey);

    await fs.mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });
    try {
      await fs.writeFile(filePath, rawBuffer, { flag: "wx", mode: 0o600 });
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") {
        throw err;
      }
    }

    await client.documentVersion.upsert({
      where: { id: versionData.id },
      update: {
        mimeType: "text/plain; charset=utf-8",
        checksumSha256,
        storageKey,
        fileSizeBytes: rawBuffer.length,
      },
      create: {
        ...versionData,
        mimeType: "text/plain; charset=utf-8",
        checksumSha256,
        storageKey,
        fileSizeBytes: rawBuffer.length,
      },
    });

    for (const clause of clauses) {
      await client.documentClause.upsert({
        where: {
          documentVersionId_sectionRef: {
            documentVersionId: versionData.id,
            sectionRef: clause.sectionRef,
          },
        },
        update: {},
        create: {
          documentVersionId: versionData.id,
          ...clause,
        },
      });
    }
  }

  // 6. Detected Changes & Department Impacts (Cedar Heights v1.0 -> v2.0)
  const changes = [
    {
      id: "chg-cedar-facade",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      documentId: "doc-cedar-brief",
      fromVersionId: "ver-cedar-v1",
      toVersionId: "ver-cedar-v2",
      fromVersionNumber: "v1.0",
      toVersionNumber: "v2.0",
      attribute: "Entrance facade",
      summary: "Facade material changed from Limestone to Terracotta",
      changeDelta: "Material substitution",
      previousValue: "Limestone",
      newValue: "Terracotta",
      originalSectionRef: "Sec 1.1",
      originalQuote: "Entrance facade: Limestone",
      revisedSectionRef: "Sec 1.1",
      revisedQuote: "Entrance facade: Terracotta",
      status: "pending" as const,
      confidence: "high" as const,
      confidenceNote: "Explicit attribute match across both brief versions.",
      explicitFact:
        "The brief explicitly updates the entrance facade material from Limestone to Terracotta.",
      detectedAt: new Date("2027-01-24T10:18:00Z"),
      impacts: [
        {
          department: "Marketing" as const,
          explanation:
            "Existing exterior renders, launch brochures, and visual hoardings depicting a limestone entrance may no longer reflect the revised brief.",
          suggestedAction:
            "Hold final print production and queue hero visual renders for update once approved.",
          isInferred: true,
        },
        {
          department: "Sales" as const,
          explanation:
            "Prospective buyers reviewing earlier material boards or gallery walkthrough scripts could receive outdated facade details.",
          suggestedAction:
            "Replace sample material references in the sales gallery briefing after sign-off.",
          isInferred: true,
        },
        {
          department: "Design" as const,
          explanation:
            "Elevation schedules and supplier specification sheets will need alignment with terracotta cladding.",
          suggestedAction:
            "Confirm sample availability and lead time during reviewer inspection.",
          isInferred: true,
        },
      ],
    },
    {
      id: "chg-cedar-clubhouse",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      documentId: "doc-cedar-brief",
      fromVersionId: "ver-cedar-v1",
      toVersionId: "ver-cedar-v2",
      fromVersionNumber: "v1.0",
      toVersionNumber: "v2.0",
      attribute: "Clubhouse area",
      summary: "Clubhouse area increased by 150 sqm",
      changeDelta: "+150 sqm (+12.5%)",
      previousValue: "1,200 sqm",
      newValue: "1,350 sqm",
      originalSectionRef: "Sec 2.3",
      originalQuote: "Clubhouse area: 1,200 sqm",
      revisedSectionRef: "Sec 2.3",
      revisedQuote: "Clubhouse area: 1,350 sqm",
      status: "pending" as const,
      confidence: "high" as const,
      confidenceNote: "Direct numeric change extracted from Sec 2.3 of both versions.",
      explicitFact:
        "Clubhouse area explicitly increased from 1,200 sqm to 1,350 sqm (+150 sqm).",
      detectedAt: new Date("2027-01-24T10:18:00Z"),
      impacts: [
        {
          department: "Marketing" as const,
          explanation:
            "Published fact sheets and website amenity highlights quoting 1,200 sqm will understate the updated clubhouse footprint.",
          suggestedAction:
            "Prepare revised amenity copy stating 1,350 sqm pending formal approval.",
          isInferred: true,
        },
        {
          department: "Sales" as const,
          explanation:
            "Amenity comparisons used during buyer consultations should reflect the expanded space once confirmed.",
          suggestedAction:
            "Update presentation deck talking points after approval.",
          isInferred: true,
        },
      ],
    },
    {
      id: "chg-cedar-opening",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      documentId: "doc-cedar-brief",
      fromVersionId: "ver-cedar-v1",
      toVersionId: "ver-cedar-v2",
      fromVersionNumber: "v1.0",
      toVersionNumber: "v2.0",
      attribute: "Sales gallery opening",
      summary: "Opening date moved later by seven days",
      changeDelta: "+7 days",
      previousValue: "15 March 2027",
      newValue: "22 March 2027",
      originalSectionRef: "Sec 3.1",
      originalQuote: "Sales gallery opening: 15 March 2027",
      revisedSectionRef: "Sec 3.1",
      revisedQuote: "Sales gallery opening: 22 March 2027",
      status: "pending" as const,
      confidence: "high" as const,
      confidenceNote:
        "Explicit calendar date shift from 15 March 2027 to 22 March 2027.",
      explicitFact:
        "The sales gallery opening date explicitly shifted seven days later, to 22 March 2027.",
      detectedAt: new Date("2027-01-24T10:18:00Z"),
      impacts: [
        {
          department: "Marketing" as const,
          explanation:
            "Launch countdown campaigns, paid media schedules, and invitation mailers anchored to 15 March will require rescheduling.",
          suggestedAction:
            "Pause automated date-specific campaign assets until the reviewer confirms the new date.",
          isInferred: true,
        },
        {
          department: "Sales" as const,
          explanation:
            "Pre-booked private viewings and partner broker previews scheduled between 15 and 21 March may be affected.",
          suggestedAction:
            "Audit early-access appointment requests and prepare rescheduling notices upon approval.",
          isInferred: true,
        },
      ],
    },
    {
      id: "chg-cedar-apt-mix",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      documentId: "doc-cedar-brief",
      fromVersionId: "ver-cedar-v1",
      toVersionId: "ver-cedar-v2",
      fromVersionNumber: "v1.0",
      toVersionNumber: "v2.0",
      attribute: "Apartment mix",
      summary: "Apartment mix remained unchanged (2 BHK and 3 BHK)",
      changeDelta: "No change",
      previousValue: "2 BHK and 3 BHK",
      newValue: "Unchanged — 2 BHK and 3 BHK",
      originalSectionRef: "Sec 4.2",
      originalQuote: "Apartment mix: 2 BHK and 3 BHK",
      revisedSectionRef: "Sec 4.2",
      revisedQuote: "Apartment mix: Unchanged — 2 BHK and 3 BHK",
      status: "unchanged" as const,
      confidence: "high" as const,
      confidenceNote:
        "Confirmed unchanged between v1.0 and v2.0. No approval required.",
      explicitFact:
        "Version 2 explicitly confirms the apartment mix remains 2 BHK and 3 BHK.",
      detectedAt: new Date("2027-01-24T10:18:00Z"),
      impacts: [],
    },
  ];

  for (const chg of changes) {
    const { impacts, ...changeData } = chg;
    await client.detectedChange.upsert({
      where: { id: changeData.id },
      update: {},
      create: changeData,
    });

    for (const imp of impacts) {
      await client.departmentImpact.upsert({
        where: {
          changeId_department: {
            changeId: changeData.id,
            department: imp.department,
          },
        },
        update: {},
        create: {
          organisationId: changeData.organisationId,
          changeId: changeData.id,
          ...imp,
        },
      });
    }
  }

  // 7. Notifications
  const notifications = [
    {
      id: "ntf-alpha-1",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      targetRoles: ["reviewer" as const],
      title: "3 changes awaiting review on Cedar Heights",
      body: "Maya Nair uploaded Project Brief v2.0. Facade material, clubhouse area, and opening date changes require decision.",
      type: "review_required" as const,
      href: "/projects/prj-cedar-heights?tab=changes",
      createdAt: new Date("2027-01-24T10:20:00Z"),
    },
    {
      id: "ntf-alpha-2",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      targetRoles: ["designer" as const],
      title: "Cedar Heights v2.0 queued for reviewer sign-off",
      body: "Comparison against v1.0 identified 3 material changes and 1 unchanged clause.",
      type: "revision_uploaded" as const,
      href: "/projects/prj-cedar-heights?tab=changes",
      createdAt: new Date("2027-01-24T10:18:00Z"),
    },
    {
      id: "ntf-alpha-3",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      targetRoles: ["marketing" as const, "sales" as const],
      title: "Cedar Heights baseline v1.0 active",
      body: "No approved changes from v2.0 have been released yet. Continue referencing baseline v1.0 until reviewer approval.",
      type: "baseline_published" as const,
      href: "/projects/prj-cedar-heights?tab=overview",
      readAt: new Date("2027-01-12T10:00:00Z"),
      createdAt: new Date("2027-01-12T09:15:00Z"),
    },
    {
      id: "ntf-beta-1",
      organisationId: beta.id,
      projectId: "prj-maple-court",
      targetRoles: ["reviewer" as const],
      title: "Maple Court baseline v1.0 recorded",
      body: "Initial project brief is stored and locked as baseline. No revised versions are pending review.",
      type: "baseline_published" as const,
      href: "/projects/prj-maple-court?tab=overview",
      readAt: new Date("2027-01-18T15:00:00Z"),
      createdAt: new Date("2027-01-18T14:25:00Z"),
    },
  ];

  for (const ntf of notifications) {
    await client.notification.upsert({
      where: { id: ntf.id },
      update: {},
      create: ntf,
    });
  }

  // 8. Audit Logs
  const auditLogs = [
    {
      id: "aud-alpha-1",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      actorUserId: "usr-alpha-designer",
      actorName: "Maya Nair",
      actorRole: "designer" as const,
      action: "Uploaded revision v2.0",
      resourceType: "DocumentVersion",
      resourceId: "ver-cedar-v2",
      detail:
        "Cedar_Heights_Project_Brief_v2.txt attached without overwriting v1.0 baseline.",
      createdAt: new Date("2027-01-24T10:15:00Z"),
    },
    {
      id: "aud-alpha-2",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      actorUserId: "usr-alpha-designer",
      actorName: "Change Comparison Engine (Seeded)",
      actorRole: "designer" as const,
      action: "Identified 3 changes and 1 unchanged item",
      resourceType: "Document",
      resourceId: "doc-cedar-brief",
      detail:
        "Compared v1.0 against v2.0. Changes placed in pending review queue.",
      createdAt: new Date("2027-01-24T10:18:00Z"),
    },
    {
      id: "aud-alpha-3",
      organisationId: alpha.id,
      projectId: "prj-cedar-heights",
      actorUserId: "usr-alpha-designer",
      actorName: "Maya Nair",
      actorRole: "designer" as const,
      action: "Published baseline v1.0",
      resourceType: "DocumentVersion",
      resourceId: "ver-cedar-v1",
      detail:
        "Cedar_Heights_Project_Brief_v1.txt registered as initial project brief.",
      createdAt: new Date("2027-01-12T09:00:00Z"),
    },
    {
      id: "aud-beta-1",
      organisationId: beta.id,
      projectId: "prj-maple-court",
      actorUserId: "usr-beta-reviewer",
      actorName: "Hannah Brooks",
      actorRole: "reviewer" as const,
      action: "Published baseline v1.0",
      resourceType: "DocumentVersion",
      resourceId: "ver-maple-v1",
      detail:
        "Maple_Court_Project_Brief_v1.txt registered as initial project brief.",
      createdAt: new Date("2027-01-18T14:20:00Z"),
    },
  ];

  for (const log of auditLogs) {
    await client.auditLog.upsert({
      where: { id: log.id },
      update: {},
      create: log,
    });
  }
}

// Execute when run directly as CLI seed script
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "Refusing to run development seed script when NODE_ENV=production.",
    );
  }

  const seedPassword = process.env.SEED_DEFAULT_PASSWORD;
  if (!seedPassword || seedPassword.length < 8) {
    throw new Error(
      "SEED_DEFAULT_PASSWORD must be set in your local .env (at least 8 characters) before running db:seed.",
    );
  }

  seedDatabase(prisma, seedPassword)
    .then(() => {
      console.log("Development seed completed successfully.");
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
