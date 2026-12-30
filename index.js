const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

let messages = [];

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/index.html');
});

io.on('connection', (socket) => {
  console.log('A user connected');

  socket.emit('load messages', messages.slice(-50));

  socket.on('chat message', (data) => {
    console.log('Message: ' + data.username + ': ' + data.message);
    messages.push(data);
    io.emit('chat message', data);
  });

  socket.on('user joined', (username) => {
    console.log(username + ' joined');
    io.emit('user joined', username);
  });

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
