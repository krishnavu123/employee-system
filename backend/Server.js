const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { authenticateToken, JWT_SECRET } = require('./middleware/auth');

// Load environment variables from .env file
require('dotenv').config({ path: path.join(__dirname, '.env') });

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;

// Point static folder to React build output (dist)
const frontendPath = path.join(__dirname, '..', 'frontend', 'dist');
app.use(express.static(frontendPath));

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: [true, 'Username is required'] },
  email: { type: String, required: [true, 'Email is required'], unique: true, trim: true, lowercase: true },
  password: { type: String, required: [true, 'Password is required'] }
}, { timestamps: true });

const User = mongoose.model('User', userSchema);

// Employee Schema
const employeeSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Name is required'] },
  email: { type: String, required: [true, 'Email is required'], unique: true, trim: true, lowercase: true },
  department: { type: String, required: [true, 'Department is required'] },
  salary: { type: Number, required: [true, 'Salary is required'], min: [0, 'Salary must be non-negative'] },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' }
}, { timestamps: true });

const Employee = mongoose.model('Employee', employeeSchema);

// Auth Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ message: 'User already exists with this email' });
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({
      username,
      email,
      password: hashedPassword
    });

    await user.save();

    res.status(201).json({ message: 'User registered successfully' });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email must be unique' });
    }
    const message = error.errors ? Object.values(error.errors).map(e => e.message).join(', ') : error.message;
    res.status(400).json({ message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user._id, email: user.email, username: user.username },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Employee Routes (Open/Unprotected for simplified frontend use)
app.post('/api/employees', async (req, res) => {
  try {
    const employee = new Employee(req.body);
    await employee.save();
    res.status(201).json(employee);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email must be unique' });
    }
    const message = error.errors ? Object.values(error.errors).map(e => e.message).join(', ') : error.message;
    res.status(400).json({ message });
  }
});

app.get('/api/employees/active', async (req, res) => {
  try {
    const activeEmps = await Employee.find({ status: 'ACTIVE' });
    res.json(activeEmps);
  } catch (error) {
    res.status(500).json({ message: 'Server error fetching active employees' });
  }
});

app.get('/api/employees/:id', async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) return res.status(404).json({ message: 'Employee not found' });
    res.json(employee);
  } catch (error) {
    res.status(400).json({ message: 'Invalid employee ID' });
  }
});

app.put('/api/employees/:id', async (req, res) => {
  try {
    const updatedEmployee = await Employee.findByIdAndUpdate(
      req.params.id,
      { $set: req.body },
      { new: true, runValidators: true }
    );
    if (!updatedEmployee) return res.status(404).json({ message: 'Employee not found' });
    res.json(updatedEmployee);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email must be unique' });
    }
    const message = error.errors ? Object.values(error.errors).map(e => e.message).join(', ') : error.message;
    res.status(400).json({ message });
  }
});

app.delete('/api/employees/:id', async (req, res) => {
  try {
    const employee = await Employee.findByIdAndUpdate(
      req.params.id,
      { status: 'INACTIVE' },
      { new: true }
    );
    if (!employee) return res.status(404).json({ message: 'Employee not found' });
    res.json({ message: 'Employee marked as INACTIVE' });
  } catch (error) {
    res.status(400).json({ message: 'Invalid employee ID' });
  }
});

// Fallback to React App for non-API requests
app.use((req, res, next) => {
  if (req.path.startsWith('/api')) {
    return next();
  }
  res.sendFile(path.join(frontendPath, 'index.html'));
});

async function startServer() {
  let uri = MONGO_URI;
  try {
    if (uri) {
      console.log('Connecting to primary MONGO_URI...');
      await mongoose.connect(uri);
      console.log('MongoDB connected to external database successfully.');
    } else {
      throw new Error('No MONGO_URI configured in environment.');
    }
  } catch (error) {
    console.warn(`Primary MongoDB connection failed: ${error.message}. Falling back to In-Memory Database...`);
    try {
      const memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri();
      await mongoose.connect(uri);
      console.log('MongoDB connected to In-Memory Database successfully.');
    } catch (memError) {
      console.error('In-Memory MongoDB connection failed:', memError.message);
      process.exit(1);
    }
  }

  app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
}

startServer();