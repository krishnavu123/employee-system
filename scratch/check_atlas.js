const mongoose = require('mongoose');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'backend', '.env') });

const MONGO_URI = process.env.MONGO_URI;

const employeeSchema = new mongoose.Schema({
  name: String,
  email: String,
  department: String,
  salary: Number,
  status: String
}, { timestamps: true });

const Employee = mongoose.model('Employee', employeeSchema);

async function check() {
  console.log('Connecting to:', MONGO_URI);
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected!');
    const count = await Employee.countDocuments({});
    console.log('Total employees in database:', count);
    const employees = await Employee.find({});
    console.log('All records:', JSON.stringify(employees, null, 2));
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await mongoose.disconnect();
  }
}

check();
