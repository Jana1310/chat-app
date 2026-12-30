const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const Database = require('better-sqlite3');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// إنشاء قاعدة البيانات
const db = new Database('chat.db');

// إنشاء جدول الرسائل
db.exec(`
  CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT,
    message TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

// إرسال الرسائل القديمة عند اتصال مستخدم جديد
io.on('connection', (socket) => {
  console.log('A user connected');

  // جلب آخر 50 رسالة من قاعدة البيانات
  const messages = db.prepare('SELECT * FROM messages ORDER BY id DESC LIMIT 50').all();
  socket.emit('load messages', messages.reverse());

  socket.on('chat message', (data) => {
    console.log('Message: ' + data.username + ': ' + data.message);

    // حفظ الرسالة في قاعدة البيانات
    db.prepare('INSERT INTO messages (username, message) VALUES (?, ?)').run(data.username, data.message);

    // إرسال الرسالة لكل المستخدمين
    io.emit('chat message', data);
  });

  socket.on('user joined', (username) => {
    console.log(username + ' joined');
    io.emit('user joined', username);
  });
  // تبادل إشارات WebRTC
socket.on('call offer', (offer) => {
  socket.broadcast.emit('call offer', offer);
});

socket.on('call answer', (answer) => {
  socket.broadcast.emit('call answer', answer);
});

socket.on('ice candidate', (candidate) => {
  socket.broadcast.emit('ice candidate', candidate);
});
});


const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('Server is running on port ' + PORT);
});
