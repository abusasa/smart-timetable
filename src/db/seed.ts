import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

async function main() {
  const { seedOrResetDemoData } = await import("./reset-demo");
  const res = await seedOrResetDemoData({ force: false });
  if (res.skipped) {
    console.log("Database already seeded, skipping.");
  } else {
    console.log(
      `Seed complete: ${res.teachers} teachers, ${res.groups} groups, ${res.rooms} rooms, ${res.lessons} lessons.`
    );
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
