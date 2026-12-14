
require('dotenv').config();

const app = require('./app');
const { startAttendanceScheduler } = require('./services/attendanceScheduler');


const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
    startAttendanceScheduler();

});
