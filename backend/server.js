const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");
const rooms = {};
const app = express();
const saveRoomRoute = require("./routes/saveRoom");

app.use(cors());
app.use(express.json({ limit: "50mb" }));

app.use("/api", saveRoomRoute);

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
  },
});



io.on("connection", (socket) => {
  socket.on("joinRoom", (roomId) => {
    if (!rooms[roomId]) {
      rooms[roomId] = [];
    }

    if (!rooms[roomId].includes(socket.id)) {
    rooms[roomId].push(socket.id);
    }
  
    if (rooms[roomId].length >= 4) {
      socket.emit("room-full");
      return;
    }
  
    socket.join(roomId);
  
    console.log(`${socket.id} joined ${roomId}`);
  
    io.to(roomId).emit("room-users", rooms[roomId]);
  });

  socket.on("offer", ({ roomId, offer }) => {

    console.log("SERVER OFFER:", roomId);

    
    socket.to(roomId).emit("offer", { offer, sender: socket.id,});
  });
  
  socket.on("answer", ({ roomId, answer }) => {

    console.log("SERVER ANSWER:", roomId);

    socket.to(roomId).emit("answer", { answer, sender: socket.id, });
  });
  
  socket.on("ice-candidate", ({ roomId, candidate }) => {
    socket.to(roomId).emit("ice-candidate", {candidate, sender: socket.id, });
  });

  socket.on("request-history", ({ roomId }) => {
      socket.to(roomId).emit("history-requested", { requesterId: socket.id,});
  });

  socket.on("send-history", ({targetId, history}) => {
    io.to(targetId).emit("drawing-history", history);
  });

  console.log("User Connected:", socket.id);

  socket.on("disconnect", () => {
    for (const roomId in rooms) {

      rooms[roomId] =
        rooms[roomId].filter(
          id => id !== socket.id
        );
  
      io.to(roomId).emit("room-users", rooms[roomId]);
  
      if (rooms[roomId].length === 0) {
        delete rooms[roomId];
      }
    }

    console.log("User Disconnected:", socket.id);
  });
});

server.listen(3001, () => {
  console.log("Server running on port 3001");
});