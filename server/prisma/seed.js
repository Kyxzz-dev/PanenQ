import { PrismaClient } from "../src/generated/prisma/client.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import "dotenv/config";

const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
});

const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const categories = [
  {
    code: "STD_B",
    name: "Surat Tanda Daftar Usaha Perkebunan (STD-B)",
    sort_order: 1,
  },
  {
    code: "LAND_OWNERSHIP",
    name: "Bukti Kepemilikan Tanah",
    sort_order: 2,
  },
  {
    code: "SPPL",
    name: "Surat Pernyataan Pengelolaan Lingkungan (SPPL)",
    sort_order: 3,
  },
  {
    code: "GROUP_INTERNAL_CONTROL",
    name: "Dokumen Pembentukan Kelompok dan Tim Kendali Internal",
    sort_order: 4,
  },
];

async function main() {
  for (const category of categories) {
    await prisma.ispo_document_types.upsert({
      where: { code: category.code },
      update: {
        name: category.name,
        sort_order: category.sort_order,
      },
      create: category,
    });
  }

  console.log("Kategori ISPO berhasil disiapkan.");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });