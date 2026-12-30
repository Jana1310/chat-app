const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const mongoose = require('mongoose');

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

// === Schema الرسائل ===
const MessageSchema = new mongoose.Schema({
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

  // قراءة الرسائل من قاعدة البيانات
  Message.find().sort({ timestamp: 1 }).limit(50).then((msgs) => {
    socket.emit('load messages', msgs);
  });

  socket.on('chat message', async (data) => {
    console.log('Message: ' + data.username + ': ' + data.message);
    const saved = await Message.create(data);   // ← حفظ في MongoDB 💾
    io.emit('chat message', saved);
  });

  socket.on('user joined', (username) => {
    console.log(username + ' joined');
    io.emit('user joined', username);
  });

  socket.on('call offer', (offer) => socket.broadcast.emit('call offer', offer));
  socket.on('call answer', (answer) => socket.broadcast.emit('call answer', answer));
  socket.on('ice candidate', (candidate) => socket.broadcast.emit('ice candidate', candidate));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log('Server is running on port ' + PORT);
});
