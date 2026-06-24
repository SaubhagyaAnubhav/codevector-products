const express = require("express");
const prisma = require("./prisma");

const router = express.Router();

function encodeCursor(product) {
  const cursorData = {
    createdAt: product.createdAt.toISOString(),
    id: product.id
  };

  return Buffer.from(JSON.stringify(cursorData)).toString("base64");
}

function decodeCursor(cursor) {
  try {
    return JSON.parse(Buffer.from(cursor, "base64").toString("utf-8"));
  } catch (error) {
    return null;
  }
}

router.get("/", async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 100);
    const category = req.query.category;
    const cursor = req.query.cursor;
    const snapshot = req.query.snapshot;

    const snapshotTime = snapshot ? new Date(snapshot) : new Date();

    if (Number.isNaN(snapshotTime.getTime())) {
      return res.status(400).json({
        error: "Invalid snapshot time"
      });
    }

    let cursorFilter = {};

    if (cursor) {
      const decodedCursor = decodeCursor(cursor);

      if (!decodedCursor || !decodedCursor.createdAt || !decodedCursor.id) {
        return res.status(400).json({
          error: "Invalid cursor"
        });
      }

      const cursorCreatedAt = new Date(decodedCursor.createdAt);

      cursorFilter = {
        OR: [
          {
            createdAt: {
              lt: cursorCreatedAt
            }
          },
          {
            createdAt: cursorCreatedAt,
            id: {
              lt: decodedCursor.id
            }
          }
        ]
      };
    }

    const where = {
      createdAt: {
        lte: snapshotTime
      },
      ...(category ? { category } : {}),
      ...cursorFilter
    };

    const products = await prisma.product.findMany({
      where,
      orderBy: [
        {
          createdAt: "desc"
        },
        {
          id: "desc"
        }
      ],
      take: limit + 1
    });

    const hasMore = products.length > limit;
    const items = hasMore ? products.slice(0, limit) : products;

    const nextCursor =
      hasMore && items.length > 0
        ? encodeCursor(items[items.length - 1])
        : null;

    res.json({
      data: items,
      pagination: {
        limit,
        hasMore,
        nextCursor,
        snapshot: snapshotTime.toISOString()
      }
    });
  } catch (error) {
    console.error("Error fetching products:", error);

    res.status(500).json({
      error: "Something went wrong while fetching products"
    });
  }
});

module.exports = router;