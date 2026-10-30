
const express = require('express');
const cors = require('cors');

const app = express();

app.use(cors());
app.use(express.json());

const userRoutes = require('./routes/userRoutes');
const colorRoutes = require('./routes/colorRoutes');
const sizeRoutes = require('./routes/sizeRoutes');
const variantRoutes = require('./routes/variantRoutes');
app.use('/api/users', userRoutes);
app.use('/api/colors', colorRoutes);

app.use('/api/sizes', sizeRoutes);
app.use('/api/variants', variantRoutes);

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Krishna Furnitures API is connected!'
  });
});

module.exports = app;
