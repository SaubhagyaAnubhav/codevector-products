require("dotenv").config();

const express = require("express");
const cors = require("cors");
const productRoutes = require("./product.routes");

const app = express();

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    message: "CodeVector Product Browser Backend is running",
    routes: {
      products: "/api/products",
      health: "/health"
    }
  });
});

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    time: new Date().toISOString()
  });
});

app.use("/api/products", productRoutes);

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});