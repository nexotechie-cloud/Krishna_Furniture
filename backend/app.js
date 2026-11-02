
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();

app.use(cors());
app.use(express.json());
app.use('/uploads/sofa-management/images', express.static(path.join(__dirname, 'uploads', 'sofa-management', 'images'), { fallthrough: false, dotfiles: 'deny', index: false, maxAge: '1d' }));
app.use('/uploads/enquiries/images', express.static(path.join(__dirname, 'uploads', 'enquiries', 'images'), { fallthrough: false, dotfiles: 'deny', index: false, maxAge: '1d' }));

const userRoutes = require('./routes/userRoutes');
const colorRoutes = require('./routes/colorRoutes');
const sizeRoutes = require('./routes/sizeRoutes');
const variantRoutes = require('./routes/variantRoutes');
app.use('/api/users', userRoutes);
app.use('/api/colors', colorRoutes);

app.use('/api/sizes', sizeRoutes);
app.use('/api/variants', variantRoutes);
app.use('/api/enquiries', require('./routes/enquiryRoutes'));
app.use('/api/customers', require('./routes/customerRoutes'));
app.use('/api/reviews', require('./routes/reviewRoutes'));
app.use('/api/sofas', require('./routes/sofaRoutes'));
app.use('/api/orders', require('./routes/orderRoutes'));
app.use('/api/mattresses', require('./routes/mattressRoutes'));

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Krishna Furnitures API is connected!'
  });
});

module.exports = app;
