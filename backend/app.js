const express = require("express");
const cors = require("cors");
const path = require("path");
const { getAllowedOrigins } = require("./security/authConfig");
const { validateOrigin } = require("./middleware/requestSecurity");

const app = express();

app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("X-Frame-Options", "DENY");
  res.set("Referrer-Policy", "same-origin");
  next();
});
app.use(validateOrigin);
app.use(
  cors({
    origin(origin, callback) {
      callback(null, !origin || getAllowedOrigins().has(origin));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    // ORIGINAL IMPLEMENTATION (Git HEAD): allowedHeaders: ["Content-Type", "X-CSRF-Protection"],
    allowedHeaders: ["Content-Type", "X-CSRF-Protection", "Authorization"],
  }),
);
app.use(express.json({ limit: "20kb", strict: true }));
app.use(
  "/uploads/mattresses/images",
  express.static(path.join(__dirname, "uploads", "mattresses", "images"), {
    fallthrough: false,
    dotfiles: "deny",
    index: false,
    maxAge: "1d",
  }),
);
app.use(
  "/uploads/sofa-management/images",
  express.static(path.join(__dirname, "uploads", "sofa-management", "images"), {
    fallthrough: false,
    dotfiles: "deny",
    index: false,
    maxAge: "1d",
  }),
);
app.use(
  "/uploads/enquiries/images",
  express.static(path.join(__dirname, "uploads", "enquiries", "images"), {
    fallthrough: false,
    dotfiles: "deny",
    index: false,
    maxAge: "1d",
  }),
);
app.use(
  "/uploads/employees/images",
  express.static(path.join(__dirname, "uploads", "employees", "images"), {
    fallthrough: false,
    dotfiles: "deny",
    index: false,
    maxAge: "1d",
  }),
);


app.use('/api/enquiries', require('./routes/enquiryRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/customer-activity', require('./routes/customerActivityRoutes'));
app.use('/api/sofas', require('./routes/sofaRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/hr', require('./routes/hrRoutes'));
app.use('/api/attendance', require('./routes/attendanceRoutes'));
const userRoutes = require("./routes/userRoutes");
app.use("/api/users", userRoutes);

const roleRoutes = require("./routes/roleRoutes");
app.use("/api/roles", roleRoutes);

const authRoutes = require("./routes/authRoutes");
app.use("/api/auth", authRoutes);
app.use("/api/colors", require("./routes/colorRoutes"));
app.use("/api/sizes", require("./routes/sizeRoutes"));
app.use("/api/variants", require("./routes/variantRoutes"));
app.use("/api/enquiries", require("./routes/enquiryRoutes"));
app.use("/api/customers", require("./routes/customerRoutes"));
app.use("/api/reviews", require("./routes/reviewRoutes"));
app.use("/api/sofas", require("./routes/sofaRoutes"));
app.use("/api/orders", require("./routes/orderRoutes"));
app.use("/api/mattresses", require("./routes/mattressRoutes"));
app.use('/api/pricing', require('./routes/pricingRoutes'));

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Krishna Furnitures API is connected!",
  });
});

module.exports = app;
