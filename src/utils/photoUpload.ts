/**
 * Chuẩn hóa ảnh tải lên từ điện thoại/máy tính sang đúng tỉ lệ ảnh thẻ 3x4 (300x400px JPEG)
 * để lưu nhẹ trong SQLite và dùng trực tiếp cho hồ sơ thi lên đai / thi đấu.
 */
export function processIdPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Vui lòng chọn tệp hình ảnh (JPG, PNG, WEBP).'));
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      reject(new Error('Ảnh quá lớn (tối đa 10MB). Vui lòng chọn ảnh khác.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Ảnh không hợp lệ.'));
      img.onload = () => {
        const targetW = 300;
        const targetH = 400; // chuẩn tỉ lệ 3x4
        const targetRatio = targetW / targetH;
        const srcRatio = img.width / img.height;

        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (srcRatio > targetRatio) {
          // Ảnh rộng hơn 3:4 -> cắt giữa theo chiều ngang
          sw = img.height * targetRatio;
          sx = (img.width - sw) / 2;
        } else {
          // Ảnh cao hơn 3:4 -> ưu tiên lấy phần trên (khuôn mặt)
          sh = img.width / targetRatio;
          sy = Math.max(0, (img.height - sh) * 0.2);
        }

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh.'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetW, targetH);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Tải file ảnh thẻ 3x4 xuống máy để nộp hồ sơ thi thăng đai / thi đấu
 */
export function downloadIdPhoto(dataUrl: string, studentCode: string, fullName: string): void {
  const safeName = fullName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = `AnhThe3x4_${studentCode}_${safeName}.jpg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
