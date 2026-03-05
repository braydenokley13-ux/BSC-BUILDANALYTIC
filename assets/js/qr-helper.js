// ─── BSC-BUILDANALYTIC v2: QR Code Helper ────────────────────────────────────
// Thin wrapper around the qrcode.js CDN library.
// Requires: https://cdn.jsdelivr.net/npm/qrcode@1.5.4/build/qrcode.min.js

/**
 * Generate a QR code onto a canvas element.
 * @param {HTMLCanvasElement} canvas - the canvas to draw onto
 * @param {string} text             - the URL or text to encode
 * @param {number} size             - width/height in pixels (default 200)
 * @returns {Promise<void>}
 */
async function generateQRCode(canvas, text, size = 200) {
  if (typeof QRCode === 'undefined') {
    console.error('qrcode.js library not loaded');
    return;
  }
  await QRCode.toCanvas(canvas, text, {
    width: size,
    margin: 2,
    color: { dark: '#1e1b4b', light: '#ffffff' },
  });
}

/**
 * Download the QR code canvas as a PNG file.
 * @param {HTMLCanvasElement} canvas
 * @param {string} filename
 */
function downloadQRCode(canvas, filename = 'formula-qr.png') {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
