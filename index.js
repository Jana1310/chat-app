const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] }
});

// === ربط MongoDB ===
const uri = process.env.MONGO_URI;
mongoose.connect(uri)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch((err) => console.log('❌ MongoDB Error:', err.message));

// === Schema الغرف ===
const RoomSchema = new mongoose.Schema({
  name: { type: String, unique: true },
  password: String
});
const Room = mongoose.model('Room', RoomSchema);

// === Schema الرسائل ===
const MessageSchema = new mongoose.Schema({
  room: String,
  username: String,
  message: String,
  timestamp: { type: Date, default: Date.now }
});
const Message = mongoose.model('Message', MessageSchema);

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

io.on('connection', (socket) => {
  console.log('A user connected');

  // الانضمام لغرفة
  socket.on('join room', async ({ username, room, password }, callback) => {
    try {
      let existingRoom = await Room.findOne({ name: room });

      if (existingRoom) {
        // الغرفة موجودة → تحقق من كلمة المرور
        const match = await bcrypt.compare(password, existingRoom.password);
        if (!match) {
          callback({ success: false, error: '❌ كلمة المرور خاطئة!' });
          return;
        }
      } else {
        // غرفة جديدة → أنشئها
        const hashedPassword = await bcrypt.hash(password, 10);
        await Room.create({ name: room, password: hashedPassword });
      }

      // انضم للغرفة
      socket.join(room);
      socket.room = room;
      socket.username = username;

      // أرسل رسائل الغرفة فقط
      const msgs = await Message.find({ room })
        .sort({ timestamp: 1 }).limit(100);
      callback({ success: true, messages: msgs });

      // أخبر الآخرين
      socket.to(room).emit('user joined', username);
      console.log(`${username} joined room ${room}`);
    } catch (err) {
      callback({ success: false, error: err.message });
    }
  });

  // إرسال رسالة
  socket.on('chat message', async (data) => {
    if (!socket.room) return;
    const saved = await Message.create({
      room: socket.room,
      username: data.username,
      message: data.message
    });
    io.to(socket.room).emit('chat message', saved);
  });

  socket.on('user joined', (username) => {
    if (socket.room) socket.to(socket.room).emit('user joined', username);
  });

  socket.on('call offer', (offer) => socket.to(socket.room).emit('call offer', offer));
  socket.on('call answer', (answer) => socket.to(socket.room).emit('call answer', answer));
  socket.on('ice candidate', (candidate) => socket.to(socket.room).emit('ice candidate', candidate));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('Server is running on port ' + PORT);
});
