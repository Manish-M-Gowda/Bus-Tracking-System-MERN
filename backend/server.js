const { MongoClient } = require('mongodb');
const mongoUrl = 'mongodb://localhost:27017';
const mongoClient = new MongoClient(mongoUrl);
let mongoDb;

async function connectMongo() {
  await mongoClient.connect();
  mongoDb = mongoClient.db('citybus_mongo');
  console.log('MongoDB Connected');
}
connectMongo();

// ==================== AUTO-SYNC MySQL → MongoDB ====================
async function syncStudentsToMongo() {
  db.query('SELECT * FROM students', async (err, results) => {
    if (err) {
      console.error('SYNC ERROR (MySQL):', err);
      return;
    }
    try {
      if (!mongoDb) {
        console.warn('MongoDB not connected. Skipping sync.');
        return;
      }
      // Clear old data
      await mongoDb.collection('students').deleteMany({});
      // Insert fresh data
      if (results.length > 0) {
        await mongoDb.collection('students').insertMany(results);
        console.log(`SYNCED ${results.length} students → MongoDB`);
      }
    } catch (mongoErr) {
      console.error('SYNC ERROR (MongoDB):', mongoErr);
    }
  });
}
const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const dotenv = require('dotenv');

dotenv.config();
const app = express();

app.use(cors());
app.use(express.json());

// MySQL Connection
const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',           // Change if needed
  password: 'dba@123',           // Your MySQL password
  database: 'citybus_db'
});

db.connect((err) => {
  if (err) {
    console.error('MySQL Error:', err);
    return;
  }
  console.log('✅ MySQL Connected!');
});

// ==================== ADMIN LOGIN ====================
app.post('/api/admin/login', (req, res) => {
  const { username, password } = req.body;
  if (username === 'admin' && password === 'admin123') {
    res.json({ success: true, token: 'fake-jwt-token' });
  } else {
    res.status(401).json({ success: false, message: 'Invalid credentials' });
  }
});
// ==================== STUDENT LOGIN + AUTO REGISTER ====================
// ==================== STUDENT LOGIN / AUTO REGISTER (MySQL + MongoDB) ====================
app.post('/api/student/login', async (req, res) => {
  const { roll_no, name, email } = req.body;

  console.log('STUDENT LOGIN →', { roll_no, name, email });

  if (!roll_no || !name) {
    return res.status(400).json({ error: 'Roll No & Name required' });
  }

  // === 1. CHECK IF EXISTS IN MySQL ===
  db.query('SELECT * FROM students WHERE roll_no = ?', [roll_no], async (err, results) => {
    if (err) {
      console.error('MySQL ERROR:', err);
      return res.status(500).json({ error: 'DB Error' });
    }

    if (results.length > 0) {
      // === EXISTING STUDENT ===
      const student = results[0];
      console.log('LOGIN SUCCESS →', roll_no);

      // SYNC TO MONGODB (optional: log login event)
      (async () => {
        try {
          if (mongoDb) {
            await mongoDb.collection('student_registrations').updateOne(
              { student_id: student.id },
              { $set: { last_login: new Date(), login_count: { $inc: 1 } } },
              { upsert: true }
            );
          }
        } catch (e) { /* ignore */ }
      })();

      return res.json({ success: true, student });
    } else {
      // === AUTO REGISTER NEW STUDENT ===
      db.query(
        'INSERT INTO students (roll_no, name, email, pass_status) VALUES (?, ?, ?, "pending")',
        [roll_no, name, email || null],
        async (err, result) => {
          if (err) {
            console.error('MySQL REGISTER ERROR:', err);
            return res.status(500).json({ error: 'Register failed' });
          }

          const newStudent = {
            id: result.insertId,
            roll_no,
            name,
            email: email || null,
            pass_status: 'pending'
          };
          console.log('NEW STUDENT REGISTERED → MySQL:', newStudent);

          // === 2. SAVE TO MONGODB (FSD PROOF) ===
          (async () => {
            try {
              if (!mongoDb) {
                console.warn('MongoDB not connected. Skipping.');
                return;
              }
              await mongoDb.collection('student_registrations').insertOne({
                student_id: newStudent.id,
                roll_no: newStudent.roll_no,
                name: newStudent.name,
                email: newStudent.email,
                registered_at: new Date(),
                last_login: new Date(),
                login_count: 1,
                source: 'student-portal'
              });
              console.log('MongoDB → New student saved:', roll_no);
            } catch (mongoErr) {
              console.error('MongoDB INSERT FAILED:', mongoErr);
            }
          })();

          // === AUTO-SYNC FULL STUDENTS LIST (OPTIONAL) ===
          if (typeof syncStudentsToMongo === 'function') {
            syncStudentsToMongo();
          }

          res.json({ success: true, student: newStudent, message: 'Registered & logged in!' });
        }
      );
    }
  });
});

// ==================== BUSES (Tracking + Mgmt) ====================
app.get('/api/buses', (req, res) => {
  db.query('SELECT * FROM buses ORDER BY last_updated DESC', (err, results) => {
    res.json(results);
  });
});

app.post('/api/buses', (req, res) => {
  const { bus_number, route, driver_id } = req.body;
  db.query('INSERT INTO buses (bus_number, route, driver_id) VALUES (?, ?, ?)',
    [bus_number, route, driver_id],
    (err, result) => {
      if (err) return res.status(500).json(err);
      res.json({ id: result.insertId, message: 'Bus added!' });
    }
  );
});

// ==================== UPDATE BUS LOCATION (TRIGGER FIRES) ====================
// ==================== UPDATE BUS LOCATION (SQL + MONGODB) ====================
app.put('/api/buses/:id/location', async (req, res) => {
  const busId = parseInt(req.params.id);
  const { location } = req.body;

  console.log('PUT → ID:', busId, 'Location:', location);

  // === VALIDATION (KEEP YOUR LOGIC) ===
  if (!location || location.trim() === '') {
    return res.status(400).json({ error: 'Location required' });
  }

  if (isNaN(busId)) {
    return res.status(400).json({ error: 'Invalid bus ID' });
  }

  const newStatus = location.trim() !== 'Depot' ? 'running' : 'stopped';

  // === 1. UPDATE MySQL (FOR DBMS) ===
  db.query(
    'UPDATE buses SET current_location = ?, status = ? WHERE id = ?',
    [location.trim(), newStatus, busId],
    (err, result) => {
      if (err) {
        console.error('MySQL ERROR:', err);
        return res.status(500).json({ error: 'Database error: ' + err.message });
      }
      if (result.affectedRows === 0) {
        return res.status(404).json({ error: 'Bus not found' });
      }

      console.log('MySQL SUCCESS → Bus', busId, 'at', location, '| Status:', newStatus);

      // === 2. SAVE TO MONGODB (FOR FSD) ===
      (async () => {
        try {
          if (!mongoDb) {
            console.warn('MongoDB not connected. Skipping insert.');
            return;
          }
          await mongoDb.collection('bus_locations').insertOne({
            bus_id: busId,
            location: location.trim(),
            status: newStatus,
            timestamp: new Date(),
            source: 'admin-tracking'
          });
          console.log('MongoDB SUCCESS → Saved location for Bus', busId);
        } catch (mongoErr) {
          console.error('MongoDB INSERT FAILED:', mongoErr);
          // Don't fail the request — SQL already worked
        }
      })();

      // === SEND RESPONSE ===
      res.json({
        success: true,
        message: `Location: ${location} | Status: ${newStatus.toUpperCase()}`
      });
    }
  );
});

// ==================== DRIVERS ====================
app.get('/api/drivers', (req, res) => {
  db.query('SELECT * FROM drivers WHERE is_active = TRUE', (err, results) => {
    res.json(results);
  });
});

app.post('/api/drivers', (req, res) => {
  const { name, license, phone } = req.body;
  db.query('INSERT INTO drivers (name, license, phone) VALUES (?, ?, ?)',
    [name, license, phone],
    (err, result) => {
      res.json({ id: result.insertId });
    }
  );
});

// ==================== STUDENTS + PASSES ====================
app.get('/api/students', (req, res) => {
  db.query(`
        SELECT s.*, pa.amount, pa.payment_status 
        FROM students s 
        LEFT JOIN pass_applications pa ON s.id = pa.student_id 
        ORDER BY s.id DESC
    `, (err, results) => {
    res.json(results);
  });
});
// ==================== SYNC STUDENTS TO MONGODB (ADMIN BUTTON) ====================
app.get('/api/sync/students-to-mongo', async (req, res) => {
  try {
    // 1. Fetch from MySQL
    db.query('SELECT * FROM students', async (err, results) => {
      if (err) {
        console.error('MySQL Sync Error:', err);
        return res.status(500).json({ error: 'MySQL failed' });
      }

      // 2. Clear & Insert into MongoDB
      if (mongoDb) {
        await mongoDb.collection('students').deleteMany({});
        if (results.length > 0) {
          await mongoDb.collection('students').insertMany(results);
        }
        console.log(`SYNCED ${results.length} students → MongoDB`);
      }

      res.json({
        success: true,
        message: `Synced ${results.length} students to MongoDB!`
      });
    });
  } catch (err) {
    console.error('Sync Failed:', err);
    res.status(500).json({ error: 'Sync failed' });
  }
});

// ==================== ADMIN: ADD STUDENT (SQL + MONGODB) ====================
app.post('/api/students', async (req, res) => {
  const { name, roll_no, email, phone } = req.body;

  // === VALIDATION ===
  if (!name || !roll_no || !email) {
    return res.status(400).json({ error: 'Name, Roll No, Email required' });
  }

  // === 1. INSERT INTO MySQL (DBMS) ===
  db.query(
    'INSERT INTO students (name, roll_no, email, phone) VALUES (?, ?, ?, ?)',
    [name, roll_no, email, phone || null],
    async (err, result) => {
      if (err) {
        console.error('MySQL INSERT ERROR:', err);
        if (err.code === 'ER_DUP_ENTRY') {
          return res.status(400).json({ error: 'Roll No already exists' });
        }
        return res.status(500).json({ error: 'Database error' });
      }

      const newStudentId = result.insertId;
      console.log('MySQL → New student added by Admin:', roll_no, '| ID:', newStudentId);
      // AUTO-SYNC TO MONGODB
      syncStudentsToMongo();

      // === 2. SAVE TO MONGODB (FSD) ===
      (async () => {
        try {
          if (!mongoDb) {
            console.warn('MongoDB not connected. Skipping log.');
            return;
          }
          await mongoDb.collection('student_registrations').insertOne({
            student_id: newStudentId,
            roll_no,
            name,
            email,
            phone: phone || null,
            registered_at: new Date(),
            source: 'admin-dashboard'
          });
          console.log('MongoDB → Admin-created student logged:', roll_no);
        } catch (mongoErr) {
          console.error('MongoDB INSERT FAILED:', mongoErr);
        }
      })();

      // === SEND RESPONSE ===
      res.json({
        success: true,
        id: newStudentId,
        message: 'Student added successfully'
      });
    }
  );
});

app.post('/api/pass/apply', (req, res) => {
  const { student_id, amount } = req.body;
  const payment_id = 'PAY' + Date.now();
  db.query(`
        INSERT INTO pass_applications (student_id, amount, payment_id) 
        VALUES (?, ?, ?)
    `, [student_id, amount, payment_id], (err, result) => {
    if (err) return res.status(500).json(err);
    // TRIGGER fires automatically!
    res.json({ success: true, payment_id });
  });
});
// ==================== PENDING PASSES (Filtered) ====================
app.get('/api/pending-passes', (req, res) => {
  db.query(`
      SELECT s.name, s.roll_no, pa.amount, pa.payment_status, pa.payment_id, pa.application_date
      FROM students s 
      INNER JOIN pass_applications pa ON s.id = pa.student_id 
      WHERE pa.payment_status = 'pending'
      ORDER BY pa.application_date DESC
  `, (err, results) => {
    if (err) return res.status(500).json(err);
    res.json(results || []);
  });
});
// ==================== GET STUDENT PASS ====================
app.get('/api/pass/student/:id', (req, res) => {
  const studentId = req.params.id;
  db.query(
    'SELECT * FROM pass_applications WHERE student_id = ? ORDER BY application_date DESC LIMIT 1',
    [studentId],
    (err, results) => {
      if (err) {
        console.error('DB ERROR:', err);
        return res.status(500).json({ error: 'DB Error' });
      }
      res.json(results[0] || null);
    }
  );
});
// ==================== APPLY PASS (With Form Data) ====================
app.post('/api/pass/apply', (req, res) => {
  const { student_id, amount, payment_id = 'PAY' + Date.now() } = req.body;
  db.query(`
      INSERT INTO pass_applications (student_id, amount, payment_id, payment_status) 
      VALUES (?, ?, ?, 'pending')
  `, [student_id, amount, payment_id], (err, result) => {
    if (err) return res.status(500).json(err);
    // TRIGGER fires for expiry simulation
    res.json({ success: true, payment_id, message: 'Application submitted! Status: Pending' });
  });
});
// ==================== ACTIVE BUSES (CURSOR PROC) ====================
app.get('/api/active-buses', (req, res) => {
  db.query('CALL sp_get_active_buses()', (err, results) => {
    res.json(results[0]);
  });
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`🚀 Backend: http://localhost:${PORT}`);
});