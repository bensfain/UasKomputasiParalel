export const resetCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
  
    ctx.clearRect(
      0,
      0,
      canvas.width,
      canvas.height
    );
  
    ctx.drawImage(
      originalImageRef.current,
      0,
      0,
      canvas.width,
      canvas.height
    );
  };