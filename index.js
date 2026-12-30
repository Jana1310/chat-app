const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const app = express();
app.use(cors());
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*', methods: ['GET', 'POST'] } });

const uri = process.env.MONGO_URI;
mongoose.connect(uri)
  .then(() => console.log('✅ MongoDB Connected'))
  .catch((err) => console.log('❌ MongoDB Error:', err.message));

const RoomSchema = new mongoose.Schema({ name: { type: String, unique: true }, password: String });
const Room = mongoose.model('Room', RoomSchema);

const MessageSchema = new mongoose.Schema({
  room: String, username: String, message: String,
  timestamp: { type: Date, default: Date.now }
});
const Message = mongoose.model('Message', MessageSchema);

app.get('/', (req, res) => res.sendFile(__dirname + '/index.html'));

io.on('connection', (socket) => {
  console.log('A user connected');

  socket.on('join room', async ({ username, room, password }, callback) => {
    try {
      let existingRoom = await Room.findOne({ name: room });
      if (existingRoom) {
        const match = await bcrypt.compare(password, existingRoom.password);
        if (!match) { callback({ success: false, error: '❌ كلمة المرور خاطئة!' }); return; }
      } else {
        const hashedPassword = await bcrypt.hash(password, 10);
        await Room.create({ name: room, password: hashedPassword });
      }
      socket.join(room);
      socket.room = room;
      socket.username = username;
      const msgs = await Message.find({ room }).sort({ timestamp: 1 }).limit(100);
      callback({ success: true, messages: msgs });
      socket.to(room).emit('user joined', username);
      console.log(`${username} joined room ${room}`);
    } catch (err) { callback({ success: false, error: err.message }); }
  });

  socket.on('chat message', async (data) => {
    if (!socket.room) return;
    const saved = await Message.create({ room: socket.room, username: data.username, message: data.message });
    io.to(socket.room).emit('chat message', saved);
  });

  // === WebRTC داخل الغرفة ===
  socket.on('call offer', (offer) => socket.to(socket.room).emit('call offer', offer));
  socket.on('call answer', (answer) => socket.to(socket.room).emit('call answer', answer));
  socket.on('ice candidate', (candidate) => socket.to(socket.room).emit('ice candidate', candidate));
  socket.on('screen share offer', (offer) => socket.to(socket.room).emit('screen share offer', offer));
  socket.on('screen share answer', (answer) => socket.to(socket.room).emit('screen share answer', answer));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log('Server is running on port ' + PORT));
