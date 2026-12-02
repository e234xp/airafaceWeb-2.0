// 人員／訪客照片在「選好檔案之後」的共用處理。
// 單筆新增（PersonForm.vue）與批次匯入（PersonManagementForm.vue）都用這裡的函式，
// 同一張照片不管從哪個入口進來，送給後端的內容都一樣。

/**
 * 把使用者選的檔案讀成 data URL（`data:image/...;base64,...`）。
 * @param {Blob} file 使用者選的檔案
 * @returns {Promise<string>} 檔案內容的 data URL；讀檔失敗時 reject
 */
export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * 把 data URL 載入成圖片元素，載入完成才回傳，所以拿到後可以直接讀寬高或畫到 canvas。
 * 手機直拍的照片檔內帶有方向資訊，瀏覽器載入時會自動轉正，後續處理看到的就是轉正後的畫面。
 * @param {string} dataUrl 圖片的 data URL
 * @returns {Promise<HTMLImageElement>} 載入完成的圖片；內容不是瀏覽器能解開的圖片時 reject
 */
export function loadImageFromDataUrl(dataUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('image decode failed'));
    img.src = dataUrl;
  });
}

/**
 * 把照片轉成送給後端的註冊照：維持原圖尺寸、不裁切，重新存成最高品質的 JPEG。
 * @param {HTMLImageElement} img 已載入完成的照片
 * @returns {string} JPEG 的 data URL
 */
export function toRegisterPhotoDataUrl(img) {
  const canvas = document.createElement('canvas');
  // 不縮放：縮小會讓臉跟著變小，後端可能因此判成臉太小
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d').drawImage(img, 0, 0);
  return canvas.toDataURL('image/jpeg', 1.0);
}

// 顯示用照片是正方形，這是它的邊長（像素）。新增與匯入都用這個數字，要改尺寸只需要改這裡。
export const DISPLAY_PHOTO_SIZE_PX = 500;

/**
 * 把照片轉成送給後端的顯示用照片：整張圖等比例縮放（不變形、不裁切），
 * 置中放進 DISPLAY_PHOTO_SIZE_PX 見方的畫布，存成最高品質的 JPEG。
 * 照片不是正方形時，畫布上沒被照片蓋到的兩側會是黑色。
 * @param {HTMLImageElement} img 已載入完成的照片
 * @returns {string} JPEG 的 data URL
 */
export function toDisplayPhotoDataUrl(img) {
  const canvas = document.createElement('canvas');
  canvas.width = DISPLAY_PHOTO_SIZE_PX;
  canvas.height = DISPLAY_PHOTO_SIZE_PX;

  // 用較長的那一邊算縮放比例，長邊剛好貼齊畫布，短邊就一定放得進去
  const scale = Math.max(img.naturalWidth, img.naturalHeight) / DISPLAY_PHOTO_SIZE_PX;
  const drawWidth = Math.floor(img.naturalWidth / scale);
  const drawHeight = Math.floor(img.naturalHeight / scale);
  const offsetX = Math.floor((DISPLAY_PHOTO_SIZE_PX - drawWidth) / 2);
  const offsetY = Math.floor((DISPLAY_PHOTO_SIZE_PX - drawHeight) / 2);
  canvas.getContext('2d').drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

  return canvas.toDataURL('image/jpeg', 1.0);
}

/**
 * 去掉 data URL 開頭的 `data:...;base64,`，只留下 API 要的 base64 內容。
 * @param {string} dataUrl 圖片的 data URL
 * @returns {string} base64 內容；傳入的不是 base64 data URL 時回傳空字串
 */
export function dataUrlToBase64(dataUrl) {
  const marker = ';base64,';
  const markerIndex = dataUrl.indexOf(marker);
  return markerIndex >= 0 ? dataUrl.substring(markerIndex + marker.length) : '';
}
