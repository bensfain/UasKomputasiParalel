export function floodFill(
    ctx,
    startX,
    startY,
    fillColor
  ) {
    const canvas = ctx.canvas;
  
    const imageData = ctx.getImageData(
      0,
      0,
      canvas.width,
      canvas.height
    );
  
    const data = imageData.data;
  
    const startPos =
      (startY * canvas.width + startX) * 4;
  
    const targetColor = [
      data[startPos],
      data[startPos + 1],
      data[startPos + 2],
      data[startPos + 3],
    ];
  
    if (colorsMatch(targetColor, fillColor)) {
      return;
    }
  
    const stack = [[startX, startY]];
  
    while (stack.length > 0) {
      const [x, y] = stack.pop();
  
      if (
        x < 0 ||
        x >= canvas.width ||
        y < 0 ||
        y >= canvas.height
      ) {
        continue;
      }
  
      const pos =
        (y * canvas.width + x) * 4;
  
      const currentColor = [
        data[pos],
        data[pos + 1],
        data[pos + 2],
        data[pos + 3],
      ];
  
      if (!colorsMatch(currentColor, targetColor)) {
        continue;
      }
  
      data[pos] = fillColor[0];
      data[pos + 1] = fillColor[1];
      data[pos + 2] = fillColor[2];
      data[pos + 3] = fillColor[3];
  
      stack.push([x + 1, y]);
      stack.push([x - 1, y]);
      stack.push([x, y + 1]);
      stack.push([x, y - 1]);
    }
  
    ctx.putImageData(imageData, 0, 0);
}
  
export function hexToRGBA(hex) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
  
    return [r, g, b, 255];
}
  
function colorsMatch(a, b) {
    return (
      a[0] === b[0] &&
      a[1] === b[1] &&
      a[2] === b[2] &&
      a[3] === b[3]
    );
}