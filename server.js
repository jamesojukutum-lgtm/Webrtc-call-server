require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: '*', methods: ['GET','POST'] }
});

const PORT = process.env.PORT || 4000;
const users = new Map();

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('register', (userId) => {
    users.set(userId, socket.id);
    socket.data.userId = userId;
  });

  socket.on('startCall', (data) => {
    const { fromUserId, toUserId, callType, channelName } = data;
    const calleeSocketId = users.get(toUserId);
    if (!calleeSocketId) return socket.emit('callError',{message:'User offline'});
    io.to(calleeSocketId).emit('incomingCall', { fromUserId, callType, channelName });
  });

  socket.on('acceptCall', (data) => {
    const { fromUserId, toUserId, channelName } = data;
    const callerSocketId = users.get(fromUserId);
    if (!callerSocketId) return socket.emit('callError',{message:'Caller offline'});
    io.to(callerSocketId).emit('callAccepted',{toUserId,channelName});
  });

  socket.on('rejectCall', (data) => {
    const { fromUserId, toUserId } = data;
    const callerSocketId = users.get(fromUserId);
    if (callerSocketId) io.to(callerSocketId).emit('callRejected',{toUserId});
  });

  socket.on('webrtc-offer', (data) => {
    const { fromUserId, toUserId, sdp } = data;
    const id = users.get(toUserId);
    if (id) io.to(id).emit('webrtc-offer',{fromUserId,sdp});
  });

  socket.on('webrtc-answer', (data) => {
    const { fromUserId, toUserId, sdp } = data;
    const id = users.get(toUserId);
    if (id) io.to(id).emit('webrtc-answer',{fromUserId,sdp});
  });

  socket.on('webrtc-ice-candidate', (data) => {
    const { fromUserId, toUserId, candidate } = data;
    const id = users.get(toUserId);
    if (id) io.to(id).emit('webrtc-ice-candidate',{fromUserId,candidate});
  });

  socket.on('endCall', (data) => {
    const { fromUserId, toUserId } = data;
    const id = users.get(toUserId);
    if (id) io.to(id).emit('callEnded',{fromUserId});
  });

  socket.on('disconnect', () => {
    const userId = socket.data.userId;
    if (userId && users.get(userId)===socket.id) users.delete(userId);
  });
});

app.get('/',(req,res)=>res.send('WebRTC signaling server active'));

server.listen(PORT,()=>console.log('Running on',PORT));
