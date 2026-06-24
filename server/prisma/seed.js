require("dotenv/config");

const { Pool } = require("pg");
const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("@prisma/client");


const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });
  
  const adapter = new PrismaPg(pool);
  
  const prisma = new PrismaClient({
    adapter,
  });

const TOTAL_PRODUCTS = 200000;
const BATCH_SIZE = 5000;

const categories = [
  "electronics",
  "fashion",
  "books",
  "home",
  "sports",
  "beauty",
  "toys",
  "grocery"
];

function randomPrice() {
  return Number((Math.random() * 10000 + 100).toFixed(2));
}

function randomCategory(index) {
  return categories[index % categories.length];
}

async function main() {
  console.log("Deleting old products...");
  await prisma.product.deleteMany();

  console.log(`Seeding ${TOTAL_PRODUCTS} products...`);

  const now = Date.now();

  for (let i = 0; i < TOTAL_PRODUCTS; i += BATCH_SIZE) {
    const products = [];

    for (let j = 0; j < BATCH_SIZE && i + j < TOTAL_PRODUCTS; j++) {
      const index = i + j;

      products.push({
        name: `Product ${index + 1}`,
        category: randomCategory(index),
        price: randomPrice(),
        createdAt: new Date(now - index * 1000),
        updatedAt: new Date(now - index * 1000)
      });
    }

    await prisma.product.createMany({
      data: products
    });

    console.log(`Inserted ${Math.min(i + BATCH_SIZE, TOTAL_PRODUCTS)} products`);
  }

  console.log("Seeding completed successfully.");
}

main()
  .catch((error) => {
    console.error("Seeding failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });