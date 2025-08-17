const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// สร้างการเชื่อมต่อฐานข้อมูล
const db = new sqlite3.Database(path.join(__dirname, 'db.sqlite'));

// ฟังก์ชันช่วยเหลือ (ประกาศเพียงครั้งเดียว)
function getUserByUsername(username, callback) {
  db.get('SELECT * FROM users WHERE username = ?', [username], callback);
}

// สร้างตารางทั้งหมดเมื่อเริ่มต้น
db.serialize(() => {
  // ตาราง users
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('teacher', 'parent', 'driver')),
    name TEXT NOT NULL,
    phone TEXT,
    address TEXT,
    avatar TEXT,
    van_number TEXT,
    van_route TEXT,
    school TEXT,
    grade TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  // ตาราง students
  db.run(`CREATE TABLE IF NOT EXISTS students (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    school TEXT NOT NULL,
    grade TEXT NOT NULL,
    image TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`);

  // ตาราง parent_students
  db.run(`CREATE TABLE IF NOT EXISTS parent_students (
    parent_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    relationship TEXT,
    PRIMARY KEY(parent_id, student_id),
    FOREIGN KEY(parent_id) REFERENCES users(id),
    FOREIGN KEY(student_id) REFERENCES students(id)
  )`);

  // ตาราง driver_students
  db.run(`CREATE TABLE IF NOT EXISTS driver_students (
    driver_id INTEGER NOT NULL,
    student_id INTEGER NOT NULL,
    PRIMARY KEY(driver_id, student_id),
    FOREIGN KEY(driver_id) REFERENCES users(id),
    FOREIGN KEY(student_id) REFERENCES students(id)
  )`);

  // ตาราง student_status
  db.run(`CREATE TABLE IF NOT EXISTS student_status (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN('present', 'absent', 'late')),
    arrived BOOLEAN DEFAULT 0,
    time TEXT,
    date DATE DEFAULT CURRENT_DATE,
    updated_by INTEGER,
    FOREIGN KEY(student_id) REFERENCES students(id),
    FOREIGN KEY(updated_by) REFERENCES users(id)
  )`);

  // ตาราง friends
  db.run(`CREATE TABLE IF NOT EXISTS friends (
    user_id INTEGER NOT NULL,
    friend_id INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN('pending', 'accepted', 'rejected')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(user_id, friend_id),
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(friend_id) REFERENCES users(id)
  )`);

  // ตาราง messages
  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    read BOOLEAN DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(sender_id) REFERENCES users(id),
    FOREIGN KEY(receiver_id) REFERENCES users(id)
  )`);

  // ตาราง vans
  db.run(`CREATE TABLE IF NOT EXISTS vans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    number TEXT NOT NULL,
    route TEXT NOT NULL,
    driver_id INTEGER,
    current_lat REAL,
    current_lng REAL,
    FOREIGN KEY(driver_id) REFERENCES users(id)
  )`);

  // ตาราง invitations
  db.run(`CREATE TABLE IF NOT EXISTS invitations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    van_id INTEGER NOT NULL,
    sender_id INTEGER NOT NULL,
    receiver_id INTEGER NOT NULL,
    status TEXT NOT NULL CHECK(status IN('pending', 'accepted', 'rejected')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(van_id) REFERENCES vans(id),
    FOREIGN KEY(sender_id) REFERENCES users(id),
    FOREIGN KEY(receiver_id) REFERENCES users(id)
  )`);
});

// ฟังก์ชันสำหรับดึงข้อมูลผู้ใช้จาก username
function getUserByUsername(username, callback) {
  db.get('SELECT * FROM users WHERE username = ?', [username], callback);
}

// ฟังก์ชันสำหรับเพิ่มผู้ใช้ใหม่
function addUser(userData, callback) {
  const { username, password, role, name, phone, school, grade } = userData;

  // ตรวจสอบว่าตาราง users มีอยู่แล้วก่อนเพิ่มข้อมูล
  db.run(
    `INSERT INTO users(username, password, role, name, phone, school, grade) 
    VALUES(?, ?, ?, ?, ?, ?, ?)`,
    [username, password, role, name, phone, school, grade],
    function (err) {
      if (err) {
        console.error('Error adding user:', err);
        return callback(err);
      }
      callback(null, this.lastID);
    }
  );
}

module.exports = {
  db,
  getUserByUsername,
  addUser
};