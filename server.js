const express = require('express');
const cors = require('cors');
const http = require('http');
const { Server } = require('socket.io');
const { db } = require('./database');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

// Middleware
app.use(cors());
app.use(express.json());

// สร้างตารางหากยังไม่มี
db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL,
    name TEXT NOT NULL,
    phone TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    school TEXT NOT NULL,
    grade TEXT NOT NULL,
    classroom TEXT NOT NULL,
    parent_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS parent_students (
    parent_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    PRIMARY KEY (parent_id, student_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS driver_students (
    driver_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    PRIMARY KEY (driver_id, student_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS student_status (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    status TEXT NOT NULL,
    arrived BOOLEAN DEFAULT 0,
    time TEXT,
    updated_by INTEGER,
    date DATE DEFAULT CURRENT_DATE
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS vans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    license_plate TEXT UNIQUE NOT NULL,
    capacity INTEGER NOT NULL,
    driver_id INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS friends (
    user_id INTEGER NOT NULL,
    friend_id INTEGER NOT NULL,
    status TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, friend_id)
  )`);

  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    read BOOLEAN DEFAULT 0
  )`);
});

// API ลงทะเบียน (ปรับปรุง)
app.post('/api/register', (req, res) => {
  try {
    const { username, password, name, role, phone, school, grade } = req.body;

    // ตรวจสอบข้อมูลที่จำเป็น
    if (!username || !password || !name || !role) {
      return res.status(400).json({
        success: false,
        error: 'กรุณากรอกข้อมูลให้ครบถ้วน'
      });
    }

    // ตรวจสอบ username ซ้ำ
    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'เกิดข้อผิดพลาดในการตรวจสอบผู้ใช้'
        });
      }

      if (user) {
        return res.status(400).json({
          success: false,
          error: 'ชื่อผู้ใช้นี้มีอยู่แล้ว'
        });
      }

      // เพิ่มข้อมูลผู้ใช้ใหม่
      db.run(
        'INSERT INTO users (username, password, name, role, phone, school, grade) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [username, password, name, role, phone, school, grade],
        function (err) {
          if (err) {
            console.error('Registration error:', err);
            return res.status(500).json({
              success: false,
              error: 'เกิดข้อผิดพลาดในการลงทะเบียน'
            });
          }

          res.status(201).json({
            success: true,
            message: 'ลงทะเบียนสำเร็จ',
            userId: this.lastID
          });
        }
      );
    });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

// API เข้าสู่ระบบ (ปรับปรุง)
app.post('/api/login', (req, res) => {
  console.log('Received login request:', req.body);
  try {
    const { username, password, role } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        success: false,
        error: 'กรุณากรอกชื่อผู้ใช้และรหัสผ่าน'
      });
    }

    db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
      if (err) {
        console.error('Database error:', err);
        return res.status(500).json({
          success: false,
          error: 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ'
        });
      }

      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'ไม่พบผู้ใช้นี้ในระบบ'
        });
      }

      if (user.password !== password) {
        return res.status(401).json({
          success: false,
          error: 'รหัสผ่านไม่ถูกต้อง'
        });
      }

      if (user.role !== role) {
        return res.status(403).json({
          success: false,
          error: 'บทบาทไม่ถูกต้อง'
        });
      }

      // สร้าง token (ในระบบจริงควรใช้ JWT)
      const token = 'generated-token-' + Date.now();

      res.json({
        success: true,
        message: 'เข้าสู่ระบบสำเร็จ',
        token: token,
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          role: user.role,
          phone: user.phone
        }
      });
    });
  } catch (error) {
    console.error('Server error:', error);
    res.status(500).json({
      success: false,
      error: 'เกิดข้อผิดพลาดในเซิร์ฟเวอร์'
    });
  }
});

// API สำหรับดึงข้อมูลนักเรียนตามบทบาทผู้ใช้
app.get('/api/students', (req, res) => {
  const userId = req.query.userId;
  const role = req.query.role;

  if (role === 'parent') {
    db.all(
      `SELECT s.*, ss.status, ss.arrived, ss.time 
       FROM students s
       JOIN parent_students ps ON s.id = ps.student_id
       LEFT JOIN student_status ss ON s.id = ss.student_id AND ss.date = DATE('now')
       WHERE ps.parent_id = ?`,
      [userId],
      (err, students) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json(students);
      }
    );
  } else if (role === 'driver') {
    db.all(
      `SELECT s.*, ss.status, ss.arrived, ss.time 
       FROM students s
       JOIN driver_students ds ON s.id = ds.student_id
       LEFT JOIN student_status ss ON s.id = ss.student_id AND ss.date = DATE('now')
       WHERE ds.driver_id = ?`,
      [userId],
      (err, students) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json(students);
      }
    );
  } else if (role === 'teacher') {
    db.all(
      `SELECT s.*, ss.status, ss.arrived, ss.time 
       FROM students s
       LEFT JOIN student_status ss ON s.id = ss.student_id AND ss.date = DATE('now')
       WHERE s.school = (SELECT school FROM users WHERE id = ?)`,
      [userId],
      (err, students) => {
        if (err) {
          return res.status(500).json({ error: err.message });
        }
        res.json(students);
      }
    );
  } else {
    res.status(400).json({ error: 'บทบาทไม่ถูกต้อง' });
  }
});

// API สำหรับอัปเดตสถานะนักเรียน
app.post('/api/students/status', (req, res) => {
  const { studentId, status, arrived, updatedBy } = req.body;
  const now = new Date();
  const time = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')} น.`;

  db.run(
    `INSERT INTO student_status (student_id, status, arrived, time, updated_by, date)
     VALUES (?, ?, ?, ?, ?, DATE('now'))`,
    [studentId, status, arrived ? 1 : 0, time, updatedBy],
    function (err) {
      if (err) {
        return res.status(500).json({ error: err.message });
      }

      res.json({
        success: true,
        statusId: this.lastID,
        time: time
      });
    }
  );
});

// API สำหรับดึงข้อมูลรถโรงเรียน
app.get('/api/vans', (req, res) => {
  db.all(
    'SELECT * FROM vans WHERE driver_id IS NOT NULL',
    [],
    (err, vans) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(vans);
    }
  );
});

// API สำหรับดึงข้อมูลรายสัปดาห์
app.get('/api/students/weekly', (req, res) => {
  const studentId = req.query.studentId;

  db.all(
    `SELECT * FROM student_status 
     WHERE student_id = ? AND date >= DATE('now', '-7 days')
     ORDER BY date DESC`,
    [studentId],
    (err, records) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(records);
    }
  );
});

// API สำหรับดึงข้อมูลเพื่อน
app.get('/api/friends', (req, res) => {
  const userId = req.query.userId;

  db.all(
    `SELECT u.*, f.status FROM friends f
     JOIN users u ON f.friend_id = u.id
     WHERE f.user_id = ? AND f.status = 'accepted'`,
    [userId],
    (err, friends) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(friends);
    }
  );
});

// API สำหรับดึงข้อความ
app.get('/api/messages', (req, res) => {
  const userId = req.query.userId;

  db.all(
    `SELECT m.*, u.name as sender_name FROM messages m
     JOIN users u ON m.sender_id = u.id
     WHERE m.receiver_id = ?
     ORDER BY m.created_at DESC`,
    [userId],
    (err, messages) => {
      if (err) {
        return res.status(500).json({ error: err.message });
      }
      res.json(messages);
    }
  );
});

// Socket.io Handlers
io.on('connection', (socket) => {
  console.log('socket connected', socket.id);

  socket.on('joinVan', ({ vanId, user }) => {
    // ตรวจสอบสิทธิ์การเข้าร่วม van จากฐานข้อมูล
    db.get(
      'SELECT * FROM vans WHERE id = ? AND driver_id = ?',
      [vanId, user.id],
      (err, van) => {
        if (err || !van) {
          socket.emit('joinError', { message: 'ไม่พบข้อมูลรถโรงเรียน' });
          return;
        }

        socket.join(`van:${vanId}`);
        socket.data.user = user;
        console.log(`${user.name} joined van:${vanId}`);
        socket.emit('joined', { van });
      }
    );
  });

  socket.on('leaveVan', ({ vanId }) => {
    socket.leave(`van:${vanId}`);
  });

  // driver ส่ง status update -> server broadcast ไปหาห้อง van  
  socket.on('statusUpdate', (payload) => {
    console.log('statusUpdate', payload);
    io.to(`van:${payload.vanId}`).emit('studentUpdate', payload);
  });

  // friend request / invitation
  socket.on('inviteToVan', ({ vanId, fromUser, toUserId }) => {
    io.emit('invitation', { vanId, fromUser, toUserId });
  });

  socket.on('disconnect', () => {
    console.log('socket disconnected', socket.id);
  });
});

// เริ่มเซิร์ฟเวอร์
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});