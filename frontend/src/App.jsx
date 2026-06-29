import { useEffect, useRef, useState } from "react";
import { floodFill, hexToRGBA } from "./utils/floodFill";
import { socket } from "./services/socket";
import { peerConnection } from "./services/webrtc";

function App() {
  const canvasRef = useRef(null);
  const [selectedColor, setSelectedColor] = useState("#00ff00");
  const originalImageRef = useRef(null);
  const [roomId, setRoomId] = useState("");
  const [users, setUsers] = useState([]);
  const roomIdRef = useRef("");
  const dataChannelRef = useRef(null);
  const drawingHistoryRef = useRef([]);

  // Fungsi pembantu untuk memproses data gambar yang masuk dari peer lain
  const handleIncomingDraw = (dataString) => {
    try {
      const data = JSON.parse(dataString);
      if (data.type === "draw") {

        drawingHistoryRef.current.push({
          x: data.x, y: data.y, color: data.color,
        });

        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");

        floodFill(ctx, data.x, data.y, data.color);
        console.log("Remote Draw Applied");
      }
      if (
        data.type === "test"
      ) {
  
        console.log(
          "Test Message:",
          data.message
        );
  
      }
  
    } catch (err) {
      console.error(err);
    }
  };

  // EFFECT 1: Manajemen Socket.io dan Sinkronisasi WebRTC Signaling
  useEffect(() => {
    socket.on("connect", () => {
      console.log("Connected:", socket.id);
    });

    socket.on("room-users", (users) => {
      console.log("Users:", users);
      setUsers(users);
    });

    socket.on("room-full", () => {
      alert("Room penuh!");
    });

    // 1. Menerima Offer dari Peer Pembuat Koneksi
    socket.on("offer", async ({ offer }) => {
      console.log("Offer Received. Signaling State:", peerConnection.signalingState);

      await peerConnection.setRemoteDescription(offer);
      const answer = await peerConnection.createAnswer();
      await peerConnection.setLocalDescription(answer);

      socket.emit("answer", {
        roomId: roomIdRef.current,
        answer,
      });
    });

    // 2. Menerima Answer balik dari Penerima Koneksi
    socket.on("answer", async ({ answer }) => {
      console.log("Answer Received. Current State:", peerConnection.signalingState);
      try {
        await peerConnection.setRemoteDescription(answer);
        console.log("Remote Answer Set. New State:", peerConnection.signalingState);
      } catch (err) {
        console.error("Answer Error:", err);
      }
    });

    // 3. Menerima Kandit ICE (Internet Connectivity Establishment) dari luar
    socket.on("ice-candidate", async ({ candidate }) => {
      try {
        if (candidate) {
          await peerConnection.addIceCandidate(candidate);
          console.log("ICE Candidate Added");
        }
      } catch (err) {
        console.error("ICE Error:", err);
      }
    });

    socket.on("history-requested", ({ requesterId}) => {
      socket.emit("send-history", {
        targetId: requesterId,
        history: drawingHistoryRef.current,
      });
    });

    socket.on("drawing-history", (history) => {
      console.log("History received:", history.length);

      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      history.forEach((draw)=> {
        floodFill(ctx, draw.x, draw.y, draw.color); 
      });
    });

    // --- SETUP LISTENER WEBRTC PEER CONNECTION ---
    
    // Handler ketika remote peer membuat Data Channel (Dijalankan di sisi Penerima)
    peerConnection.ondatachannel = (event) => {
      console.log("DataChannel Received");
      const channel = event.channel;
      dataChannelRef.current = channel;

      channel.onopen = () => console.log("Channel Open (Receiver Side)");
      channel.onmessage = (e) => {
        console.log("Received data:", e.data);
        handleIncomingDraw(e.data); // Warnai kanvas otomatis saat teman mewarnai
      };
    };

    // Handler untuk mengirimkan ICE Candidate lokal kita ke peer sebelah via server
    peerConnection.onicecandidate = (event) => {
      if (event.candidate && roomIdRef.current) {
        console.log("Sending ICE Candidate");
        socket.emit("ice-candidate", {
          roomId: roomIdRef.current,
          candidate: event.candidate,
        });
      }
    };

    // Cleanup saat komponen tidak lagi dipakai
    return () => {
      socket.off("connect");
      socket.off("room-users");
      socket.off("room-full");
      socket.off("offer");
      socket.off("answer");
      socket.off("ice-candidate");
    };
  }, []);

  // EFFECT 2: Inisialisasi Canvas Gambar Saat Pertama Kali Buka Aplikasi
  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const img = new Image();

    const CANVAS_WIDTH = 800;
    const CANVAS_HEIGHT = 600;
    
    img.onload = () => {
      originalImageRef.current = img;
      canvas.width = CANVAS_WIDTH;
      canvas.height = CANVAS_HEIGHT;
      ctx.drawImage(img, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    };

    img.src = "/images/house-outline.jpg";
  }, []);

  // Handler saat kanvas diklik untuk mewarnai
  const handleClick = (e) => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();

    // Hitung koordinat klik yang akurat
    const x = Math.floor(e.clientX - rect.left);
    const y = Math.floor(e.clientY - rect.top);
    const rgbaColor = hexToRGBA(selectedColor);

    console.log("Klik lokal:", x, y);
    
    // 1. Mewarnai kanvas lokal sendiri
    floodFill(ctx, x, y, rgbaColor);
    drawingHistoryRef.current.push({
      x,y,color: rgbaColor,
    });

    // 2. Kirim koordinat & warna ke peer sebelah via WebRTC Data Channel jika terhubung
    if (dataChannelRef.current && dataChannelRef.current.readyState === "open") {
      const payload = JSON.stringify({
        type: "draw",
        x,
        y,
        color: rgbaColor
      });
      dataChannelRef.current.send(payload);
      console.log("Data mewarnai terkirim ke peer.");
    }
  };

  const resetCanvas = () => {
    if (!originalImageRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(originalImageRef.current, 0, 0, canvas.width, canvas.height);
  };

  const saveCollaboration = async () => {
    const canvas = canvasRef.current;
    const image = canvas.toDataURL("image/png");
  
    try {
      const response = await fetch("http://localhost:3001/api/save-room", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          roomId,
          image,
        }),
      });
  
      const result = await response.json();
      console.log(result);
      alert("Berhasil disimpan!");
    } catch (err) {
      console.error(err);
      alert("Gagal menyimpan");
    }
  };

  const saveCanvas = () => {
    const canvas = canvasRef.current;
    const image = canvas.toDataURL("image/png");
    const link = document.createElement("a");

    link.href = image;
    link.download = "colorsync-artwork.png";
    link.click();
  };

  const joinRoom = () => {
    roomIdRef.current = roomId;
    socket.emit("joinRoom", roomId);

    setTimeout(() => {
      socket.emit("request-history", { roomId });
    }, 1000);
  };

  // Fungsi membuat offer (Dijalankan oleh Pembuat Koneksi Pertama)
  const createOffer = async () => {

    if(peerConnection.signalingState !== "stable") {
      alert("Peer sedang dalam proses koneksi.");
      return;
    }
    // Membuat jalur data channel
    const channel = peerConnection.createDataChannel("colorsync");
    dataChannelRef.current = channel;

    channel.onopen = () => console.log("Data Channel Open (Sender Side)!");
    channel.onmessage = (event) => {
      console.log("Received:", event.data);
      handleIncomingDraw(event.data);
    };

    console.log("Before Offer State:", peerConnection.signalingState);

    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    console.log("After Local Offer State:", peerConnection.signalingState);

    socket.emit("offer", {
      roomId,
      offer,
    });
  };

  return (
    <div style={{ padding: "20px", fontFamily: "sans-serif" }}>
      <h1>ColorSync</h1>

      <div style={{ marginBottom: "20px" }}>
        <label>Pilih Warna: </label>
        <input
          type="color"
          value={selectedColor}
          onChange={(e) => setSelectedColor(e.target.value)}
        />
        
        <button onClick={saveCanvas} style={{ marginLeft: "10px" }}>
          Save PNG
        </button>

        <button onClick={resetCanvas} style={{ marginLeft: "10px" }}>
          Reset
        </button>
      </div>

      <div style={{ marginBottom: "20px" }}>
        <input
          value={roomId}
          onChange={(e) => setRoomId(e.target.value)}
          placeholder="ROOM123"
        />

        <button onClick={joinRoom} style={{ marginLeft: "5px" }}>
          Join Room
        </button>

        <button onClick={createOffer} style={{ marginLeft: "5px" }}>
          Connect Peer (P2P)
        </button>

        <button
        onClick={() => {
          console.log(
            "Channel State:",
            dataChannelRef.current?.readyState
          );

          if (
            dataChannelRef.current?.readyState ===
            "open"
          ) {
            dataChannelRef.current.send(
              JSON.stringify({
                type: "test",
                message: "Hello Peer"
              })
            );
          }
        }}
      >
        Send Test
      </button>

      <button
        onClick={saveCollaboration}
      >
        Save Collaboration
      </button>
      </div>

      <p>Users in Room: {users.length}</p>

      {/* Catatan: Atribut width & height dihapus karena sudah diatur dinamis di useEffect */}
      <canvas
        ref={canvasRef}
        onClick={handleClick}
        style={{
          border: "1px solid black",
          cursor: "pointer",
          display: "block"
        }}
      />
    </div>
  );
}

export default App;