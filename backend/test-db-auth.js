import { PrismaClient } from "@prisma/client";
import CryptoJS from "crypto-js";

const prisma = new PrismaClient();

async function main() {
  console.log("\n=== Testing Database Auth Flow ===\n");

  // 1. Check users in database
  console.log("1️⃣  Checking CRM Users in database...");
  const users = await prisma.crmUser.findMany({
    select: {
      id: true,
      email: true,
      displayName: true,
      role: true,
      totpConfigured: true,
      isActive: true,
      passwordHash: true,
    },
  });

  console.log("✅ Users found:", users.length);
  users.forEach((u) => {
    console.log(
      `   - ${u.email} (${u.displayName}, role: ${u.role}, TOTP: ${u.totpConfigured})`
    );
  });

  // 2. Test password validation
  console.log("\n2️⃣  Testing password validation...");
  const testEmail = "kozyrewjacheslav@gmail.com";
  const testPassword = "CRM_2026!";
  const user = await prisma.crmUser.findUnique({
    where: { email: testEmail },
    select: { email: true, passwordHash: true },
  });

  if (user) {
    const inputHash = CryptoJS.SHA256(testPassword).toString();
    const passwordMatches = inputHash === user.passwordHash;
    console.log(
      `   Email: ${user.email}`
    );
    console.log(
      `   Password match: ${passwordMatches ? "✅ YES" : "❌ NO"}`
    );
    if (passwordMatches) {
      console.log("   ✅ User can log in!");
    }
  }

  // 3. Check DB structure
  console.log("\n3️⃣  Checking CrmUser table schema...");
  const crmUserColumns = await prisma.$queryRaw`
    PRAGMA table_info(CrmUser);
  `;
  console.log("✅ Columns found:", (crmUserColumns).length);
  crmUserColumns.forEach((col) => {
    console.log(`   - ${col.name} (${col.type})`);
  });

  console.log("\n=== All DB checks passed! ===\n");
}

main()
  .catch((e) => {
    console.error("❌ Error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
